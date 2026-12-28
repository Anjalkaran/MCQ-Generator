import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { getR2Config, signedR2Request, signR2PresignedUrl } from '@/lib/video/r2-client';

export const runtime = 'nodejs';

async function verifyAdminToken(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) return { ok: false as const, status: 401, error: 'Administrator authentication token is required.' };
  try {
    const decoded: any = await getFirebaseAuth().verifyIdToken(idToken);
    const isAdmin =
      decoded?.admin === true ||
      Boolean(decoded?.email && ADMIN_EMAILS.includes(String(decoded.email).toLowerCase()));
    if (!isAdmin) return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

/**
 * Admin-only Private Study Material PDF Upload & Verification API (Cloudflare R2).
 * Never exposes unrestricted public download URLs for protected study materials.
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await verifyAdminToken(req);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const r2Config = getR2Config();
    if (!r2Config) {
      return NextResponse.json({ error: 'Private R2 storage is not configured on this server.' }, { status: 503 });
    }

    const body = await req.json();
    const action = String(body?.action || 'create_upload_url');

    if (action === 'verify') {
      const objectKey = String(body?.objectKey || '').trim();
      if (!objectKey || objectKey.includes('..') || !objectKey.startsWith('study-materials/')) {
        return NextResponse.json({ error: 'Invalid study material objectKey.' }, { status: 400 });
      }
      const headRes = await signedR2Request({ config: r2Config, method: 'HEAD', objectKey });
      if (!headRes.ok) {
        return NextResponse.json({ verified: false, error: `PDF not found in private storage (HTTP ${headRes.status}).` }, { status: 404 });
      }
      const sizeBytes = Number(headRes.headers.get('content-length') || 0);
      const preview = signR2PresignedUrl({ config: r2Config, method: 'GET', objectKey, ttlSeconds: 600 });
      return NextResponse.json({
        verified: true,
        objectKey,
        sizeBytes,
        previewUrl: preview.url,
        previewExpiresAt: preview.expiresAt,
      });
    }

    const rawName = String(body?.fileName || 'study-material.pdf').trim();
    const cleanFileName = rawName.replace(/[^a-zA-Z0-9._-]/g, '-');
    const safeFileName = cleanFileName.toLowerCase().endsWith('.pdf') ? cleanFileName : `${cleanFileName}.pdf`;
    const language = String(body?.language || 'English').toLowerCase().replace(/[^a-z]/g, '') || 'english';
    const objectKey = `study-materials/${language}/${Date.now()}-${safeFileName}`;

    const signed = signR2PresignedUrl({
      config: r2Config,
      method: 'PUT',
      objectKey,
      ttlSeconds: 900,
    });

    await getFirebaseDb().collection('auditLogs').add({
      action: 'STUDY_MATERIAL_UPLOAD_URL_ISSUED',
      objectKey,
      language,
      adminUid: authCheck.decoded.uid,
      adminEmail: authCheck.decoded.email || null,
      createdAt: new Date(),
    });

    return NextResponse.json({
      provider: 'cloudflare_r2',
      uploadURL: signed.url,
      objectKey,
      expiresAt: signed.expiresAt,
    });
  } catch (error: any) {
    console.error('Admin study-material upload-url error:', error);
    return NextResponse.json({ error: 'Unable to initialize PDF upload.' }, { status: 500 });
  }
}
