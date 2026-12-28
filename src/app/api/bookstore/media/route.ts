import { NextRequest, NextResponse } from 'next/server';
import { getR2Config, signR2PresignedUrl } from '@/lib/video/r2-client';

export const runtime = 'nodejs';

/**
 * Controlled Public Bookstore Media Delivery.
 * Strictly permits ONLY `bookstore/covers/` images and `bookstore/samples/` approved sample PDFs.
 * Never serves private study materials, unpublished manuscripts, or video classes.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const key = String(searchParams.get('key') || '').trim();
    if (
      !key ||
      key.includes('..') ||
      key.startsWith('/') ||
      (!key.startsWith('bookstore/covers/') && !key.startsWith('bookstore/samples/'))
    ) {
      return NextResponse.json({ error: 'Forbidden media key.' }, { status: 403 });
    }

    const r2 = getR2Config();
    if (!r2) {
      return NextResponse.json({ error: 'Storage is not configured.' }, { status: 503 });
    }

    const signed = signR2PresignedUrl({ config: r2, method: 'GET', objectKey: key, ttlSeconds: 600 });
    return NextResponse.redirect(signed.url, { status: 302 });
  } catch (error: any) {
    console.error('Bookstore media proxy error:', error);
    return NextResponse.json({ error: 'Unable to load media.' }, { status: 500 });
  }
}
