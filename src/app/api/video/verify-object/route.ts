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
 * Admin-only R2 Object Verification & Preview API.
 * Runs a server-side HEAD request on the private R2 bucket to confirm the uploaded
 * MP4 / thumbnail / subtitle object exists and returns a short-lived Admin preview URL.
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await verifyAdminToken(req);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const body = await req.json();
    const objectKey = String(body?.objectKey || '').trim();
    if (!objectKey || objectKey.includes('..') || objectKey.startsWith('/')) {
      return NextResponse.json({ error: 'Valid objectKey is required.' }, { status: 400 });
    }

    const r2Config = getR2Config();
    if (!r2Config) {
      return NextResponse.json({ error: 'Cloudflare R2 is not configured on this server.' }, { status: 503 });
    }

    const headRes = await signedR2Request({ config: r2Config, method: 'HEAD', objectKey });
    if (!headRes.ok) {
      return NextResponse.json(
        { verified: false, error: `Uploaded object not found in private R2 bucket (HTTP ${headRes.status}).` },
        { status: 404 }
      );
    }

    const sizeBytes = Number(headRes.headers.get('content-length') || 0);
    const contentType = headRes.headers.get('content-type') || 'application/octet-stream';
    const etag = (headRes.headers.get('etag') || '').replace(/"/g, '');
    const preview = signR2PresignedUrl({ config: r2Config, method: 'GET', objectKey, ttlSeconds: 600 });

    await getFirebaseDb().collection('auditLogs').add({
      action: 'ADMIN_R2_OBJECT_VERIFIED',
      objectKey,
      sizeBytes,
      contentType,
      adminUid: authCheck.decoded.uid,
      adminEmail: authCheck.decoded.email || null,
      createdAt: new Date(),
    });

    return NextResponse.json({
      verified: true,
      objectKey,
      sizeBytes,
      contentType,
      etag,
      previewUrl: preview.url,
      previewExpiresAt: preview.expiresAt,
    });
  } catch (error: any) {
    console.error('Admin verify-object error:', error);
    return NextResponse.json({ error: 'Unable to verify uploaded object.' }, { status: 500 });
  }
}
