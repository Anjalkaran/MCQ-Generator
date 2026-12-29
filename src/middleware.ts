import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Staging Access Restriction Middleware.
 * When deployed to private cloud staging (NEXT_PUBLIC_APP_ENV=staging) with
 * STAGING_BASIC_AUTH_USER and STAGING_BASIC_AUTH_PASS configured, enforces
 * HTTP Basic Auth and noindex headers on every route.
 */
export function middleware(request: NextRequest) {
  const isStaging = process.env.NEXT_PUBLIC_APP_ENV === 'staging';
  if (!isStaging) {
    return NextResponse.next();
  }

  const expectedUser = (process.env.STAGING_BASIC_AUTH_USER || '').trim();
  const expectedPass = (process.env.STAGING_BASIC_AUTH_PASS || '').trim();

  // Allow Razorpay server-to-server webhook POST delivery to bypass staging Basic Auth ONLY.
  // The webhook route itself strictly enforces mandatory HMAC-SHA256 `x-razorpay-signature` verification.
  if (request.nextUrl.pathname === '/api/payment/webhook' && request.method === 'POST') {
    const res = NextResponse.next();
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return res;
  }

  // Allow Firebase-Bearer-authenticated POST API calls (which carry `Authorization: Bearer <idToken>`
  // instead of Basic Auth) so each API route can enforce its own strict Firebase Admin/Student auth.
  const authHeader = request.headers.get('authorization') || '';
  if (
    authHeader.startsWith('Bearer ') &&
    (((request.method === 'POST' || request.method === 'DELETE') &&
      (request.nextUrl.pathname === '/api/video/verify-object' ||
        request.nextUrl.pathname === '/api/bookstore/admin/books')) ||
      (request.method === 'PATCH' &&
        (request.nextUrl.pathname === '/api/bookstore/admin/orders' ||
          request.nextUrl.pathname === '/api/bookstore/admin/interest')) ||
      (request.method === 'POST' &&
      (request.nextUrl.pathname === '/api/video/upload-url' ||
        request.nextUrl.pathname === '/api/video/playback-token' ||
        request.nextUrl.pathname === '/api/video/progress' ||
        request.nextUrl.pathname === '/api/launch-controls' ||
        request.nextUrl.pathname === '/api/bookstore/upload-asset' ||
        request.nextUrl.pathname === '/api/bookstore/checkout' ||
        request.nextUrl.pathname === '/api/bookstore/addresses' ||
        request.nextUrl.pathname === '/api/bookstore/admin/config' ||
        request.nextUrl.pathname === '/api/study-material/upload-url' ||
        request.nextUrl.pathname === '/api/study-material/access-url' ||
        request.nextUrl.pathname === '/api/study-material/upload' ||
        request.nextUrl.pathname === '/api/reasoning/exam-score' ||
        request.nextUrl.pathname === '/api/exam/start' ||
        request.nextUrl.pathname === '/api/exam/submit' ||
        request.nextUrl.pathname === '/api/admin/subscriptions' ||
        request.nextUrl.pathname === '/api/payment/upgrade-quote' ||
        request.nextUrl.pathname === '/api/leaderboard/preferences' ||
        request.nextUrl.pathname === '/api/syllabus/availability')) ||
      (request.method === 'GET' &&
        (request.nextUrl.pathname === '/api/video/storage-usage' ||
          request.nextUrl.pathname === '/api/video/progress' ||
          request.nextUrl.pathname === '/api/cutover/pilot-status' ||
          request.nextUrl.pathname === '/api/launch-controls' ||
          request.nextUrl.pathname === '/api/bookstore/books' ||
          request.nextUrl.pathname === '/api/bookstore/orders' ||
          request.nextUrl.pathname === '/api/bookstore/addresses' ||
          request.nextUrl.pathname === '/api/bookstore/admin/orders' ||
          request.nextUrl.pathname === '/api/bookstore/admin/config' ||
          request.nextUrl.pathname === '/api/bookstore/admin/interest' ||
          request.nextUrl.pathname === '/api/reasoning/exam-paper' ||
          request.nextUrl.pathname === '/api/admin/subscriptions' ||
          request.nextUrl.pathname === '/api/payment/receipt' ||
          request.nextUrl.pathname === '/api/leaderboard' ||
          request.nextUrl.pathname === '/api/leaderboard/test' ||
          request.nextUrl.pathname === '/api/syllabus/availability')))
  ) {
    const res = NextResponse.next();
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return res;
  }

  // Enforce Basic Auth on all other staging routes whenever staging credentials are configured
  if (expectedUser && expectedPass) {
    if (authHeader && authHeader.startsWith('Basic ')) {
      try {
        const decoded = atob(authHeader.slice(6));
        const sep = decoded.indexOf(':');
        const user = sep >= 0 ? decoded.slice(0, sep) : '';
        const pass = sep >= 0 ? decoded.slice(sep + 1) : '';
        if (user === expectedUser && pass === expectedPass) {
          const res = NextResponse.next();
          res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
          return res;
        }
      } catch {
        // Fall through to 401
      }
    }

    return new NextResponse('Anjalkaran Academy Staging — Authorized Testers Only', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Anjalkaran Academy Staging"',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });
  }

  const res = NextResponse.next();
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icons/|bird-icon.png|header-logo.png).*)'],
};
