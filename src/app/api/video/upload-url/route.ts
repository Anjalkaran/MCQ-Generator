import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';

export const runtime = 'nodejs';

/**
 * Authorized Admin Video Upload URL API (Cloudflare Stream Direct Creator Upload).
 * - Verifies Firebase ID token and Admin role server-side.
 * - Never exposes CLOUDFLARE_STREAM_API_TOKEN or signing keys to the browser.
 * - When Cloudflare credentials are not configured, returns a clearly labelled
 *   `PENDING_CLOUDFLARE_CREDENTIALS` staging simulation descriptor.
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

    const isAdmin =
      decoded?.admin === true ||
      Boolean(decoded?.email && ADMIN_EMAILS.includes(String(decoded.email).toLowerCase()));

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden: Administrator permissions required to upload video assets.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const episodeId = String(body?.episodeId || '').trim().toUpperCase();
    const language = String(body?.language || 'English').trim();
    const maxDurationSeconds = Math.min(Math.max(Number(body?.maxDurationSeconds || 3600), 60), 14400);

    if (!episodeId || !/^[A-Z0-9-]+$/.test(episodeId)) {
      return NextResponse.json({ error: 'Valid episodeId is required.' }, { status: 400 });
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_STREAM_API_TOKEN;
    const allowedOrigins = (process.env.CLOUDFLARE_ALLOWED_ORIGINS || 'anjalkaran.in,staging.anjalkaran.in')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const db = getFirebaseDb();

    // Live Cloudflare Stream integration (only when owner configures server env vars)
    if (accountId && apiToken) {
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/direct_upload`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            maxDurationSeconds,
            requireSignedURLs: true,
            allowedOrigins,
            meta: {
              episodeId,
              language,
              uploadedBy: decoded.email || decoded.uid,
            },
          }),
        }
      );

      const cfJson = await cfRes.json();
      if (!cfRes.ok || !cfJson?.success || !cfJson?.result?.uploadURL) {
        return NextResponse.json(
          { error: 'Cloudflare Stream direct upload initialization failed.', details: cfJson?.errors || [] },
          { status: 502 }
        );
      }

      await db.collection('auditLogs').add({
        action: 'VIDEO_UPLOAD_URL_ISSUED',
        provider: 'cloudflare_stream',
        episodeId,
        language,
        assetUid: cfJson.result.uid,
        adminUid: decoded.uid,
        adminEmail: decoded.email || null,
        createdAt: new Date(),
      });

      return NextResponse.json({
        mode: 'live_cloudflare_stream',
        simulatedStaging: false,
        uploadURL: cfJson.result.uploadURL,
        assetUid: cfJson.result.uid,
        requireSignedURLs: true,
        allowedOrigins,
      });
    }

    // Honest Staging Simulation when Cloudflare credentials are pending owner setup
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
      status: 'PENDING_CLOUDFLARE_CREDENTIALS',
      simulatedStaging: true,
      assetUid: simulatedUid,
      uploadURL: null,
      requiredEnvVars: [
        'CLOUDFLARE_ACCOUNT_ID',
        'CLOUDFLARE_STREAM_API_TOKEN',
        'CLOUDFLARE_STREAM_CUSTOMER_CODE',
        'CLOUDFLARE_STREAM_SIGNING_KEY_ID',
        'CLOUDFLARE_STREAM_SIGNING_KEY_PEM',
      ],
      message:
        'Cloudflare Stream credentials are not configured on this server. Returning staging simulation asset reference; no live video bytes are uploaded.',
    });
  } catch (error: any) {
    console.error('Admin video upload-url error:', error);
    return NextResponse.json({ error: 'Unable to initialize video upload.' }, { status: 500 });
  }
}
