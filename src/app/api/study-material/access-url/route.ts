import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { normalizeDate } from '@/lib/utils';
import { hasExamPremiumPdfAccess, resolveExamEntitlement } from '@/lib/subscriptions/entitlements';
import { getR2Config, signR2PresignedUrl } from '@/lib/video/r2-client';

export const runtime = 'nodejs';

/**
 * Protected Study Material PDF Access API.
 * Enforces publication state (PUBLISHED for students) and membership tier (free / pro / premium)
 * on the server before issuing a short-lived signed GET URL (600s TTL).
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Sign in required to access study materials.' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
    }

    const body = await req.json();
    const materialId = String(body?.materialId || '').trim();
    if (!materialId) {
      return NextResponse.json({ error: 'materialId is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const matSnap = await db.collection('studyMaterials').doc(materialId).get();
    if (!matSnap.exists) {
      return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
    }
    const mat = matSnap.data() || {};
    const isAdmin =
      decoded?.admin === true ||
      Boolean(decoded?.email && ADMIN_EMAILS.includes(String(decoded.email).toLowerCase()));

    // Non-admins can NEVER access DRAFT or ARCHIVED materials
    const status = String(mat.status || 'PUBLISHED').toUpperCase();
    if (!isAdmin && status !== 'PUBLISHED') {
      return NextResponse.json({ code: 'MATERIAL_UNPUBLISHED', error: 'This study material is not published yet.' }, { status: 403 });
    }

    const accessTier = String(mat.accessTier || 'free').toLowerCase();
    if (!isAdmin && accessTier !== 'free') {
      const userSnap = await db.collection('users').doc(decoded.uid).get();
      const userData = userSnap.data() || {};
      const matExam = String(mat.examCategory || userData.examCategory || 'MTS').toUpperCase();
      const resolved = resolveExamEntitlement(userData, matExam);

      if (resolved.status === 'expired') {
        return NextResponse.json({ code: 'SUBSCRIPTION_EXPIRED', error: 'Your subscription has expired. Renew to access this PDF.' }, { status: 403 });
      }
      if (accessTier === 'premium' && !hasExamPremiumPdfAccess(userData, matExam)) {
        return NextResponse.json({ code: 'COMPLETE_COURSE_REQUIRED', error: `${matExam} Complete Course membership is required for this study material.` }, { status: 403 });
      }
      if (accessTier === 'pro' && !resolved.hasMcqAndTestAccess) {
        return NextResponse.json({ code: 'PRO_REQUIRED', error: `Active ${matExam} subscription is required for this study material.` }, { status: 403 });
      }
    }

    // If stored in private Cloudflare R2, issue a short-lived signed GET URL
    if (mat.storageProvider === 'cloudflare_r2' && typeof mat.objectKey === 'string' && mat.objectKey.startsWith('study-materials/')) {
      const r2Config = getR2Config();
      if (!r2Config) {
        return NextResponse.json({ error: 'Private PDF storage is not configured.' }, { status: 503 });
      }
      const signed = signR2PresignedUrl({
        config: r2Config,
        method: 'GET',
        objectKey: mat.objectKey,
        ttlSeconds: Number(process.env.R2_SIGNED_URL_TTL_SECONDS || 600),
      });
      return NextResponse.json({
        authorized: true,
        provider: 'cloudflare_r2',
        url: signed.url,
        expiresAt: signed.expiresAt,
      });
    }

    // Legacy URL fallback for existing pre-v2 study materials
    if (typeof mat.content === 'string' && mat.content.startsWith('http')) {
      return NextResponse.json({ authorized: true, provider: 'legacy', url: mat.content });
    }

    return NextResponse.json({ error: 'PDF file reference is unavailable.' }, { status: 404 });
  } catch (error: any) {
    console.error('Study material access-url error:', error);
    return NextResponse.json({ error: 'Unable to open study material.' }, { status: 500 });
  }
}
