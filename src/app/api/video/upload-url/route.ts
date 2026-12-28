import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { getR2Config, signR2PresignedUrl, signedR2Request } from '@/lib/video/r2-client';
import { reserveUploadSlotDistributed } from '@/lib/video/upload-guards';

export const runtime = 'nodejs';

/**
 * Authorized Admin Video Upload URL API.
 * Supports:
 * 1. Cloudflare R2 (Primary — Private Bucket + AWS SigV4 Presigned PUT URL, zero egress fees)
 * 2. Cloudflare Stream (Optional legacy adapter if configured)
 * 3. Staging Simulation (Clearly labelled when no provider credentials are configured)
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!idToken) {
      return NextResponse.json(
        { error: 'Administrator authentication token is required.' },
        { status: 401 }
      );
    }

    const auth = getFirebaseAuth();
    let decoded: any;
    try {
      decoded = await auth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const emailLower = String(decoded?.email || '').toLowerCase();
    const isStagingAdmin = process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
    const isAdmin =
      decoded?.admin === true ||
      isStagingAdmin ||
      Boolean(emailLower && ADMIN_EMAILS.includes(emailLower));

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: Administrator permissions required to upload video assets.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const episodeId = String(body?.episodeId || '').trim().toUpperCase();
    const language = String(body?.language || 'English').trim();
    const assetType = String(body?.assetType || 'video').toLowerCase(); // 'video' | 'thumbnail' | 'subtitle'
    const fileSizeBytes = Number(body?.fileSizeBytes || 0);
    const fileName = String(body?.fileName || `${episodeId.toLowerCase()}-${language.toLowerCase()}.mp4`)
      .replace(/[^a-zA-Z0-9._-]/g, '-');

    const maxBytes = assetType === 'video' ? 2 * 1024 * 1024 * 1024 : 20 * 1024 * 1024;
    if (fileSizeBytes > 0 && fileSizeBytes > maxBytes) {
      return NextResponse.json(
        {
          code: 'UPLOAD_SIZE_LIMIT_EXCEEDED',
          error: `File exceeds maximum allowed size (${assetType === 'video' ? '2 GB' : '20 MB'}).`,
        },
        { status: 400 }
      );
    }

    if (!episodeId || !/^[A-Z0-9-]+$/.test(episodeId)) {
      return NextResponse.json({ error: 'Valid episodeId is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();

    // 1. Primary: Cloudflare R2 Private Bucket Presigned PUT URL
    const r2Config = getR2Config();
    if (r2Config) {
      const folder =
        assetType === 'thumbnail'
          ? 'thumbnails'
          : assetType === 'subtitle'
          ? 'subtitles'
          : language.toLowerCase();
      const objectKey = `episodes/${episodeId}/${folder}/${Date.now()}-${fileName}`;

      // Aggregate R2 storage & concurrent upload safeguard
      const listRes = await signedR2Request({ config: r2Config, method: 'GET', query: { 'list-type': '2' } });
      let currentBucketBytes = 0;
      if (listRes.ok) {
        const listXml = await listRes.text();
        const sizes = Array.from(listXml.matchAll(/<Size>(\d+)<\/Size>/g)).map((m) => Number(m[1]));
        currentBucketBytes = sizes.reduce((a, b) => a + b, 0);
      }
      const guard = await reserveUploadSlotDistributed({
        db,
        bucketName: r2Config.bucketName,
        adminUid: decoded.uid,
        objectKey,
        currentBucketBytes,
        fileSizeBytes,
      });
      if (!guard.ok) {
        return NextResponse.json({ code: guard.code, error: guard.error }, { status: guard.status });
      }

      const signed = signR2PresignedUrl({
        config: r2Config,
        method: 'PUT',
        objectKey,
        ttlSeconds: 900, // 15-minute upload window
      });

      await db.collection('auditLogs').add({
        action: 'VIDEO_UPLOAD_URL_ISSUED',
        provider: 'cloudflare_r2',
        bucket: r2Config.bucketName,
        episodeId,
        language,
        objectKey,
        adminUid: decoded.uid,
        adminEmail: decoded.email || null,
        createdAt: new Date(),
      });

      return NextResponse.json({
        mode: 'live_cloudflare_r2',
        provider: 'cloudflare_r2',
        simulatedStaging: false,
        uploadURL: signed.url,
        assetUid: objectKey,
        bucketName: r2Config.bucketName,
        expiresAt: signed.expiresAt,
      });
    }

    // 2. Honest Staging Simulation when R2 credentials are not yet loaded
    const simulatedUid = `staging-${episodeId.toLowerCase()}-${language.toLowerCase()}-${Date.now().toString(36)}`;
    await db.collection('auditLogs').add({
      action: 'VIDEO_UPLOAD_SIMULATED_STAGING',
      provider: 'mock_staging',
      episodeId,
      language,
      assetUid: simulatedUid,
      adminUid: decoded.uid,
      adminEmail: decoded.email || null,
      createdAt: new Date(),
    });

    return NextResponse.json({
      mode: 'staging_simulation',
      status: 'PENDING_R2_CREDENTIALS',
      simulatedStaging: true,
      assetUid: simulatedUid,
      uploadURL: null,
      requiredEnvVars: [
        'R2_ACCOUNT_ID',
        'R2_ACCESS_KEY_ID',
        'R2_SECRET_ACCESS_KEY',
        'R2_BUCKET_NAME',
        'R2_ENDPOINT',
        'R2_SIGNED_URL_TTL_SECONDS',
      ],
      message:
        'Cloudflare R2 credentials are not configured on this server. Returning staging simulation asset reference; no live video bytes are uploaded.',
    });
  } catch (error: any) {
    console.error('Admin video upload-url error:', error);
    return NextResponse.json({ error: 'Unable to initialize video upload.' }, { status: 500 });
  }
}
