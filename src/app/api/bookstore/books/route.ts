import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { DEFAULT_BOOK_CATEGORIES } from '@/lib/bookstore/types';
import { buildBookMediaUrl, isBookstoreAdmin, loadShippingConfigAdmin } from '@/lib/bookstore/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const db = getFirebaseDb();
    const { searchParams } = new URL(req.url);
    const includeAdmin = searchParams.get('admin') === '1';

    let isAdmin = false;
    if (includeAdmin) {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (token) {
        try {
          const decoded = await getFirebaseAuth().verifyIdToken(token);
          isAdmin = isBookstoreAdmin(decoded);
        } catch {
          isAdmin = false;
        }
      }
    }

    const [booksSnap, catSnap, shippingConfig] = await Promise.all([
      db.collection('books').get(),
      db.collection('bookCategories').get(),
      loadShippingConfigAdmin(db),
    ]);

    const visibleStatuses = new Set(['PUBLISHED', 'COMING_SOON', 'OUT_OF_STOCK']);
    const books = booksSnap.docs
      .map((d) => {
        const data = d.data() as Record<string, any>;
        return {
          ...data,
          id: d.id,
          frontCoverUrl: data.frontCoverUrl || buildBookMediaUrl(data.frontCoverKey),
          backCoverUrl: data.backCoverUrl || buildBookMediaUrl(data.backCoverKey),
          additionalImageUrls: Array.isArray(data.additionalImageKeys)
            ? data.additionalImageKeys.map((k: string) => buildBookMediaUrl(k)).filter(Boolean)
            : data.additionalImageUrls || [],
          availableStock: Math.max(0, Number(data.stockQuantity || 0) - Number(data.reservedQuantity || 0)),
        };
      })
      .filter((b: any) => isAdmin || visibleStatuses.has(String(b.status || '').toUpperCase()))
      .sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    const categories = catSnap.empty
      ? DEFAULT_BOOK_CATEGORIES
      : catSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }))
          .filter((c: any) => isAdmin || c.active !== false)
          .sort((a: any, b: any) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));

    return NextResponse.json({
      books,
      categories,
      shippingConfig: {
        active: shippingConfig.active,
        method: shippingConfig.method,
        flatRatePaise: shippingConfig.flatRatePaise,
        freeShippingThresholdPaise: shippingConfig.freeShippingThresholdPaise,
        fulfilmentProviderLabel: shippingConfig.fulfilmentProviderLabel,
        shippingNote: shippingConfig.shippingNote,
      },
    });
  } catch (error: any) {
    console.error('Bookstore GET /books error:', error);
    return NextResponse.json({ error: 'Unable to load bookstore catalogue.' }, { status: 500 });
  }
}
