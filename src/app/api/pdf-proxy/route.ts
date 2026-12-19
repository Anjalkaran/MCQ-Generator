import { NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { normalizeDate } from '@/lib/utils';

/**
 * Hardened PDF proxy route for Firebase Storage PDFs.
 * Enforces an explicit HTTPS domain allowlist (SSRF protection) AND
 * server-side entitlement verification for `premium-materials/` paths.
 */
const ALLOWED_PDF_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url');

  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing URL parameter.' }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL format.' }, { status: 400 });
  }

  if (parsedUrl.protocol !== 'https:' || !ALLOWED_PDF_HOSTS.has(parsedUrl.hostname)) {
    return NextResponse.json(
      { error: 'URL host is not permitted by the PDF proxy.' },
      { status: 403 }
    );
  }

  // Enforce server-side authorization for protected premium PDF storage paths
  const isProtectedMaterial = /premium-materials(%2F|\/)/i.test(rawUrl);
  if (isProtectedMaterial) {
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return NextResponse.json(
        { error: 'Authentication required to access protected study material.' },
        { status: 401 }
      );
    }
    try {
      const decoded = await getFirebaseAuth().verifyIdToken(token);
      const isAdmin =
        decoded?.admin === true ||
        Boolean(decoded?.email && ADMIN_EMAILS.includes(String(decoded.email).toLowerCase()));
      if (!isAdmin) {
        const userSnap = await getFirebaseDb().collection('users').doc(decoded.uid).get();
        const u = userSnap.data() || {};
        const expiry = normalizeDate(u.proValidUntil);
        const expired = Boolean(expiry && expiry <= new Date());
        const entitled = (u.planTier === 'premium' || u.isPro === true) && !expired && u.disabled !== true;
        if (!entitled) {
          return NextResponse.json(
            { error: 'Active eligible subscription required to access this protected PDF.' },
            { status: 403 }
          );
        }
      }
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authorization token.' }, { status: 401 });
    }
  }

  try {
    const response = await fetch(parsedUrl.toString());

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch PDF: ${response.statusText}` },
        { status: response.status }
      );
    }

    const contentType = response.headers.get('Content-Type') || 'application/pdf';
    const blob = await response.blob();
    const headers = new Headers();

    headers.set('Content-Type', contentType);
    headers.set('Cache-Control', 'private, max-age=300');
    headers.set('X-Content-Type-Options', 'nosniff');

    return new NextResponse(blob, {
      status: 200,
      headers,
    });
  } catch (error: any) {
    console.error('PDF Proxy error:', error);
    return NextResponse.json({ error: 'Failed to proxy PDF request.' }, { status: 500 });
  }
}
