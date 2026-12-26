import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth } from '@/lib/firebase-admin';
import { isBookstoreAdmin } from '@/lib/bookstore/server';
import { getR2Config, signR2PresignedUrl } from '@/lib/video/r2-client';

export const runtime = 'nodejs';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 15 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return NextResponse.json({ error: 'Administrator authentication required.' }, { status: 401 });

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }
    if (!isBookstoreAdmin(decoded)) {
      return NextResponse.json({ error: 'Forbidden: Administrator permissions required.' }, { status: 403 });
    }

    const body = await req.json();
    const assetType = String(body?.assetType || 'cover').toLowerCase(); // 'cover' | 'sample_pdf'
    const fileName = String(body?.fileName || 'asset').replace(/[^a-zA-Z0-9._-]/g, '-');
    const contentType = String(body?.contentType || '').toLowerCase();
    const fileSizeBytes = Number(body?.fileSizeBytes || 0);
    const sku = String(body?.sku || 'BOOK').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-');

    if (assetType === 'sample_pdf') {
      if (contentType && contentType !== 'application/pdf' && !fileName.toLowerCase().endsWith('.pdf')) {
        return NextResponse.json({ error: 'Only PDF files are permitted for sample pages.' }, { status: 400 });
      }
      if (fileSizeBytes > MAX_PDF_BYTES) {
        return NextResponse.json({ error: 'Sample PDF must be 15 MB or smaller.' }, { status: 400 });
      }
    } else {
      const validImg = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(contentType) ||
        /\.(jpe?g|png|webp)$/i.test(fileName);
      if (!validImg) {
        return NextResponse.json({ error: 'Only JPG, PNG, or WebP cover images are permitted.' }, { status: 400 });
      }
      if (fileSizeBytes > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: 'Cover image must be 5 MB or smaller.' }, { status: 400 });
      }
    }

    const r2Config = getR2Config();
    if (!r2Config) {
      return NextResponse.json({ error: 'Cloudflare R2 is not configured on this server.' }, { status: 503 });
    }

    const folder = assetType === 'sample_pdf' ? 'bookstore/samples' : 'bookstore/covers';
    const objectKey = `${folder}/${sku}/${Date.now()}-${fileName}`;
    const signed = signR2PresignedUrl({
      config: r2Config,
      method: 'PUT',
      objectKey,
      ttlSeconds: 900,
    });

    return NextResponse.json({
      uploadURL: signed.url,
      objectKey,
      publicMediaUrl: `/api/bookstore/media?key=${encodeURIComponent(objectKey)}`,
      expiresAt: signed.expiresAt,
    });
  } catch (error: any) {
    console.error('POST /api/bookstore/upload-asset error:', error);
    return NextResponse.json({ error: 'Unable to initialize bookstore asset upload.' }, { status: 500 });
  }
}
