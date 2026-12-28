import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { buildBookMediaUrl, isBookstoreAdmin, loadShippingConfigAdmin } from '@/lib/bookstore/server';
import { getR2Config, signR2PresignedUrl } from '@/lib/video/r2-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getFirebaseDb();
    const docSnap = await db.collection('books').doc(id).get();
    if (!docSnap.exists) {
      return NextResponse.json({ error: 'Book not found.' }, { status: 404 });
    }

    const data = docSnap.data() as Record<string, any>;
    const visibleStatuses = new Set(['PUBLISHED', 'COMING_SOON', 'OUT_OF_STOCK']);

    if (!visibleStatuses.has(String(data.status || '').toUpperCase())) {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      let isAdmin = false;
      if (token) {
        try {
          const decoded = await getFirebaseAuth().verifyIdToken(token);
          isAdmin = isBookstoreAdmin(decoded);
        } catch {
          isAdmin = false;
        }
      }
      if (!isAdmin) {
        return NextResponse.json({ error: 'Book is not available.' }, { status: 404 });
      }
    }

    let samplePdfUrl: string | undefined;
    if (data.samplePdfKey && String(data.samplePdfKey).startsWith('bookstore/samples/')) {
      const r2 = getR2Config();
      if (r2) {
        samplePdfUrl = signR2PresignedUrl({
          config: r2,
          method: 'GET',
          objectKey: String(data.samplePdfKey),
          ttlSeconds: 600,
        }).url;
      }
    }

    const shippingConfig = await loadShippingConfigAdmin(db);

    return NextResponse.json({
      book: {
        ...data,
        id: docSnap.id,
        frontCoverUrl: data.frontCoverUrl || buildBookMediaUrl(data.frontCoverKey),
        backCoverUrl: data.backCoverUrl || buildBookMediaUrl(data.backCoverKey),
        additionalImageUrls: Array.isArray(data.additionalImageKeys)
          ? data.additionalImageKeys.map((k: string) => buildBookMediaUrl(k)).filter(Boolean)
          : data.additionalImageUrls || [],
        samplePdfUrl,
        availableStock: Math.max(0, Number(data.stockQuantity || 0) - Number(data.reservedQuantity || 0)),
      },
      shippingInfo: {
        active: shippingConfig.active,
        fulfilmentProviderLabel: shippingConfig.fulfilmentProviderLabel,
        shippingNote: shippingConfig.shippingNote,
        freeShippingThresholdPaise: shippingConfig.freeShippingThresholdPaise,
      },
    });
  } catch (error: any) {
    console.error('Bookstore GET /books/[id] error:', error);
    return NextResponse.json({ error: 'Unable to load book details.' }, { status: 500 });
  }
}
