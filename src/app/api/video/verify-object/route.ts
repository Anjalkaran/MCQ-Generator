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
    const emailLower = String(decoded?.email || '').toLowerCase();
    const isStagingAdmin = process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
    const isAdmin =
      decoded?.admin === true ||
      isStagingAdmin ||
      Boolean(emailLower && ADMIN_EMAILS.includes(emailLower));
    if (!isAdmin) return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

const PERMITTED_CONTENT_TYPES: Record<string, string[]> = {
  video: ['video/mp4', 'video/quicktime', 'video/webm', 'application/octet-stream'],
  thumbnail: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  subtitle: ['text/vtt', 'text/plain', 'application/x-subrip', 'application/octet-stream'],
};

function isPermittedAssetType(assetType: string, contentType: string, objectKey: string): boolean {
  const ct = contentType.split(';')[0].trim().toLowerCase();
  const allowed = PERMITTED_CONTENT_TYPES[assetType];
  if (!allowed) return true;
  if (allowed.includes(ct)) return true;
  if (assetType === 'video' && objectKey.toLowerCase().endsWith('.mp4') && ct.startsWith('video/')) return true;
  return false;
}

/**
 * Admin-only R2 Object Verification & Preview API.
 * Runs a server-side HEAD request on the private R2 bucket to confirm the uploaded
 * MP4 / thumbnail / subtitle object exists, is non-empty, and matches permitted MIME types,
 * then returns a short-lived Admin preview URL.
 */
export async function POST(req: NextRequest) {
  try {
    const authCheck = await verifyAdminToken(req);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const body = await req.json();
    const objectKey = String(body?.objectKey || '').trim();
    const assetType = String(body?.assetType || '').trim().toLowerCase();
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

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      return NextResponse.json(
        { verified: false, code: 'EMPTY_OBJECT', error: 'Uploaded file is empty (0 bytes) and was rejected.' },
        { status: 400 }
      );
    }

    if (assetType && !isPermittedAssetType(assetType, contentType, objectKey)) {
      return NextResponse.json(
        {
          verified: false,
          code: 'INVALID_FILE_TYPE',
          error: `Unsupported ${assetType} file type (${contentType}). Please upload a permitted format.`,
        },
        { status: 400 }
      );
    }

    const preview = signR2PresignedUrl({ config: r2Config, method: 'GET', objectKey, ttlSeconds: 600 });

    await getFirebaseDb().collection('auditLogs').add({
      action: 'ADMIN_R2_OBJECT_VERIFIED',
      objectKey,
      assetType: assetType || 'unspecified',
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

/**
 * Admin-only safe cleanup of abandoned or unshared R2 objects.
 * Verifies that no other lesson references the objectKey before deleting from R2.
 */
export async function DELETE(req: NextRequest) {
  try {
    const authCheck = await verifyAdminToken(req);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const body = await req.json();
    const objectKey = String(body?.objectKey || '').trim();
    const ignoreLessonId = String(body?.ignoreLessonId || '').trim();
    if (!objectKey || objectKey.includes('..') || objectKey.startsWith('/')) {
      return NextResponse.json({ error: 'Valid objectKey is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const lessonsSnap = await db.collection('lessons').get();
    const isReferencedElsewhere = lessonsSnap.docs.some((docSnap) => {
      if (ignoreLessonId && docSnap.id === ignoreLessonId) return false;
      const d = docSnap.data() || {};
      if (d.thumbnailObjectKey === objectKey || d.providerAssetId === objectKey) return true;
      const variants = d.variants && typeof d.variants === 'object' ? Object.values(d.variants) : [];
      return variants.some(
        (v: any) => v && (v.providerAssetId === objectKey || v.subtitleAssetId === objectKey)
      );
    });

    if (isReferencedElsewhere) {
      return NextResponse.json({
        deleted: false,
        shared: true,
        message: 'Object is shared by another lesson; preserved in private R2 storage.',
      });
    }

    const r2Config = getR2Config();
    if (!r2Config) {
      return NextResponse.json({ error: 'Cloudflare R2 is not configured on this server.' }, { status: 503 });
    }

    const delRes = await signedR2Request({ config: r2Config, method: 'DELETE', objectKey });
    await db.collection('auditLogs').add({
      action: 'ADMIN_R2_OBJECT_DELETED',
      objectKey,
      status: delRes.status,
      adminUid: authCheck.decoded.uid,
      adminEmail: authCheck.decoded.email || null,
      createdAt: new Date(),
    });

    return NextResponse.json({
      deleted: delRes.ok || delRes.status === 404,
      shared: false,
      objectKey,
    });
  } catch (error: any) {
    console.error('Admin delete-object error:', error);
    return NextResponse.json({ error: 'Unable to clean up R2 object.' }, { status: 500 });
  }
}
