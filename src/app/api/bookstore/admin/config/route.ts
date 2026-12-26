import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { isBookstoreAdmin, loadShippingConfigAdmin } from '@/lib/bookstore/server';
import { DEFAULT_BOOK_CATEGORIES, type BookOrder, type BookProduct } from '@/lib/bookstore/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false as const, status: 401, error: 'Administrator authentication required.' };
  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    if (!isBookstoreAdmin(decoded)) {
      return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    }
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const db = getFirebaseDb();
    const { searchParams } = new URL(req.url);
    const csvType = searchParams.get('csv');

    const [booksSnap, ordersSnap, offersSnap, catSnap, shippingConfig] = await Promise.all([
      db.collection('books').get(),
      db.collection('bookOrders').get(),
      db.collection('bookOffers').get(),
      db.collection('bookCategories').get(),
      loadShippingConfigAdmin(db),
    ]);

    const books = booksSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as BookProduct);
    const orders = ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as BookOrder);
    const offers = offersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    const categories = catSnap.empty
      ? DEFAULT_BOOK_CATEGORIES
      : catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));

    if (csvType === 'inventory') {
      const header = 'ID,SKU,Title,Language,Status,MRP_INR,SellingPrice_INR,Stock,Reserved,LowStockThreshold';
      const rows = books.map((b) =>
        [
          b.id,
          b.sku,
          `"${(b.title || '').replace(/"/g, '""')}"`,
          b.language,
          b.status,
          ((b.mrpPaise || 0) / 100).toFixed(2),
          ((b.sellingPricePaise || 0) / 100).toFixed(2),
          b.stockQuantity || 0,
          b.reservedQuantity || 0,
          b.lowStockThreshold || 5,
        ].join(',')
      );
      return new NextResponse([header, ...rows].join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="anjalkaran-bookstore-inventory.csv"',
        },
      });
    }

    const paidOrders = orders.filter((o) => o.paymentStatus === 'PAID');
    const metrics = {
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      awaitingPacking: orders.filter((o) => o.paymentStatus === 'PAID' && o.fulfilmentStatus === 'CONFIRMED').length,
      awaitingDispatch: orders.filter((o) => o.fulfilmentStatus === 'PACKED').length,
      dispatchedOrders: orders.filter((o) => o.fulfilmentStatus === 'DISPATCHED').length,
      deliveredOrders: orders.filter((o) => o.fulfilmentStatus === 'DELIVERED').length,
      totalBookRevenuePaise: paidOrders.reduce((s, o) => s + (o.totalAmountPaise || 0), 0),
      totalShippingCollectedPaise: paidOrders.reduce((s, o) => s + (o.shippingPaise || 0), 0),
      totalRefundedPaise: orders
        .filter((o) => o.paymentStatus === 'REFUNDED')
        .reduce((s, o) => s + (o.totalAmountPaise || 0), 0),
      lowStockBooks: books.filter((b) => b.status !== 'ARCHIVED' && (b.stockQuantity || 0) <= (b.lowStockThreshold ?? 5)),
      totalSkus: books.length,
      totalStockUnits: books.reduce((s, b) => s + (b.stockQuantity || 0), 0),
    };

    return NextResponse.json({
      metrics,
      shippingConfig,
      offers,
      categories,
    });
  } catch (error: any) {
    console.error('GET /api/bookstore/admin/config error:', error);
    return NextResponse.json({ error: 'Unable to load bookstore configuration.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await req.json();
    const { kind, data } = body as { kind: 'shipping' | 'category' | 'offer'; data: any };
    const db = getFirebaseDb();
    const nowIso = new Date().toISOString();

    if (kind === 'shipping') {
      const payload = {
        active: Boolean(data?.active),
        method: data?.method || 'flat',
        flatRatePaise: Math.max(0, Math.round(Number(data?.flatRatePaise || 0))),
        weightBaseGrams: Math.max(1, Math.round(Number(data?.weightBaseGrams || 500))),
        weightBaseRatePaise: Math.max(0, Math.round(Number(data?.weightBaseRatePaise || 0))),
        weightStepGrams: Math.max(1, Math.round(Number(data?.weightStepGrams || 500))),
        weightStepRatePaise: Math.max(0, Math.round(Number(data?.weightStepRatePaise || 0))),
        freeShippingThresholdPaise: Math.max(0, Math.round(Number(data?.freeShippingThresholdPaise || 0))),
        restrictedPinCodes: Array.isArray(data?.restrictedPinCodes) ? data.restrictedPinCodes : [],
        fulfilmentProviderLabel: String(data?.fulfilmentProviderLabel || 'India Post (Manual Dispatch)'),
        shippingNote: String(data?.shippingNote || ''),
        updatedAt: nowIso,
      };
      await db.collection('bookstoreConfig').doc('shipping').set(payload, { merge: true });
      return NextResponse.json({ shippingConfig: payload });
    }

    if (kind === 'category') {
      const name = String(data?.name || '').trim();
      if (!name) return NextResponse.json({ error: 'Category name is required.' }, { status: 400 });
      const id = String(data?.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      const payload = {
        id,
        name,
        slug: id,
        displayOrder: Number(data?.displayOrder || 99),
        active: data?.active !== false,
      };
      await db.collection('bookCategories').doc(id).set(payload, { merge: true });
      return NextResponse.json({ category: payload });
    }

    if (kind === 'offer') {
      const code = String(data?.code || '').trim().toUpperCase();
      if (!code) return NextResponse.json({ error: 'Coupon code is required.' }, { status: 400 });
      const id = String(data?.id || `offer-${code.toLowerCase()}`);
      const payload = {
        id,
        code,
        description: String(data?.description || '').trim(),
        discountType: data?.discountType === 'percentage' ? 'percentage' : 'fixed',
        discountValue: Math.max(0, Number(data?.discountValue || 0)),
        minOrderPaise: Math.max(0, Math.round(Number(data?.minOrderPaise || 0))),
        maxDiscountPaise: data?.maxDiscountPaise ? Math.round(Number(data.maxDiscountPaise)) : null,
        usageLimit: Math.max(0, Math.floor(Number(data?.usageLimit || 0))),
        usedCount: Math.max(0, Math.floor(Number(data?.usedCount || 0))),
        expiresAt: data?.expiresAt || null,
        active: data?.active !== false,
        createdAt: data?.createdAt || nowIso,
      };
      await db.collection('bookOffers').doc(id).set(payload, { merge: true });
      return NextResponse.json({ offer: payload });
    }

    return NextResponse.json({ error: 'Unknown config kind.' }, { status: 400 });
  } catch (error: any) {
    console.error('POST /api/bookstore/admin/config error:', error);
    return NextResponse.json({ error: 'Unable to save bookstore configuration.' }, { status: 500 });
  }
}
