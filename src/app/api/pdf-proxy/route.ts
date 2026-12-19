import { NextResponse } from 'next/server';

/**
 * Hardened PDF proxy route for Firebase Storage PDFs.
 * Enforces an explicit HTTPS domain allowlist to prevent SSRF.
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
