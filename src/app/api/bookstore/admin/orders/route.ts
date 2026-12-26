import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { isBookstoreAdmin } from '@/lib/bookstore/server';
import type { BookOrder } from '@/lib/bookstore/types';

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
    const format = searchParams.get('format');

    const snap = await db.collection('bookOrders').get();
    const orders = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }) as BookOrder)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    if (format === 'csv') {
      const header = 'OrderRef,CreatedAt,CustomerName,Mobile,PIN,PaymentStatus,FulfilmentStatus,SubtotalINR,DiscountINR,ShippingINR,TotalINR,TrackingNumber';
      const rows = orders.map((o) =>
        [
          o.orderRef,
          o.createdAt,
          `"${(o.deliveryAddress?.name || '').replace(/"/g, '""')}"`,
          o.deliveryAddress?.mobile || '',
          o.deliveryAddress?.pinCode || '',
          o.paymentStatus,
          o.fulfilmentStatus,
          ((o.subtotalPaise || 0) / 100).toFixed(2),
          ((o.discountPaise || 0) / 100).toFixed(2),
          ((o.shippingPaise || 0) / 100).toFixed(2),
          ((o.totalAmountPaise || 0) / 100).toFixed(2),
          `"${(o.dispatchDetails?.trackingNumber || '').replace(/"/g, '""')}"`,
        ].join(',')
      );
      return new NextResponse([header, ...rows].join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="anjalkaran-bookstore-orders.csv"',
        },
      });
    }

    return NextResponse.json({ orders });
  } catch (error: any) {
    console.error('GET /api/bookstore/admin/orders error:', error);
    return NextResponse.json({ error: 'Unable to load bookstore orders.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await req.json();
    const orderRef = String(body?.orderRef || '').trim();
    if (!orderRef) return NextResponse.json({ error: 'orderRef is required.' }, { status: 400 });

    const db = getFirebaseDb();
    const orderDocRef = db.collection('bookOrders').doc(orderRef);
    const snap = await orderDocRef.get();
    if (!snap.exists) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

    const current = snap.data() as BookOrder;
    const nowIso = new Date().toISOString();
    const actor = auth.decoded.email || auth.decoded.uid;
    const nextHistory = [...(Array.isArray(current.statusHistory) ? current.statusHistory : [])];
    const updates: Record<string, any> = { updatedAt: nowIso };

    if (body.fulfilmentStatus && body.fulfilmentStatus !== current.fulfilmentStatus) {
      updates.fulfilmentStatus = body.fulfilmentStatus;
      nextHistory.push({
        type: 'FULFILMENT',
        status: body.fulfilmentStatus,
        note: String(body.note || `Fulfilment updated to ${body.fulfilmentStatus}`),
        actor,
        at: nowIso,
      });
    }

    if (body.paymentStatus && body.paymentStatus !== current.paymentStatus) {
      updates.paymentStatus = body.paymentStatus;
      nextHistory.push({
        type: 'PAYMENT',
        status: body.paymentStatus,
        note: String(body.note || `Payment status updated to ${body.paymentStatus}`),
        actor,
        at: nowIso,
      });
    }

    if (body.dispatchDetails) {
      updates.dispatchDetails = {
        shippingProvider: String(body.dispatchDetails.shippingProvider || 'India Post').trim(),
        trackingNumber: String(body.dispatchDetails.trackingNumber || '').trim(),
        dispatchDate: String(body.dispatchDetails.dispatchDate || nowIso.slice(0, 10)).trim(),
        trackingUrl: String(body.dispatchDetails.trackingUrl || '').trim() || undefined,
        deliveryNotes: String(body.dispatchDetails.deliveryNotes || '').trim() || undefined,
      };
      if (!updates.fulfilmentStatus && current.fulfilmentStatus !== 'DELIVERED') {
        updates.fulfilmentStatus = 'DISPATCHED';
      }
      nextHistory.push({
        type: 'DISPATCH',
        status: updates.dispatchDetails.trackingNumber || 'DISPATCHED',
        note: `Dispatched via ${updates.dispatchDetails.shippingProvider} (${updates.dispatchDetails.trackingNumber || 'No tracking #'})`,
        actor,
        at: nowIso,
      });
    }

    if (typeof body.manualShippingAdjustmentPaise === 'number' && current.paymentStatus === 'PENDING') {
      const adj = Math.round(body.manualShippingAdjustmentPaise);
      const nextShipping = Math.max(0, (current.shippingPaise || 0) + adj);
      const nextTotal = Math.max(0, (current.subtotalPaise || 0) - (current.discountPaise || 0) + nextShipping);
      updates.manualShippingAdjustmentPaise = adj;
      updates.shippingPaise = nextShipping;
      updates.totalAmountPaise = nextTotal;
      nextHistory.push({
        type: 'ADMIN_NOTE',
        status: 'SHIPPING_ADJUSTED',
        note: `Manual shipping adjustment: INR ${(adj / 100).toFixed(2)}`,
        actor,
        at: nowIso,
      });
    }

    updates.statusHistory = nextHistory;
    await orderDocRef.update(JSON.parse(JSON.stringify(updates)));

    if (updates.dispatchDetails && current.userId) {
      await db.collection('notifications').add({
        userId: current.userId,
        message: `Your Bookstore order ${orderRef} has been dispatched via ${updates.dispatchDetails.shippingProvider}. Tracking: ${updates.dispatchDetails.trackingNumber || 'Updated in My Orders'}.`,
        createdAt: new Date(),
        isRead: false,
      });
    }

    const updatedSnap = await orderDocRef.get();
    return NextResponse.json({ order: { id: updatedSnap.id, ...(updatedSnap.data() as any) } });
  } catch (error: any) {
    console.error('PATCH /api/bookstore/admin/orders error:', error);
    return NextResponse.json({ error: 'Unable to update order.' }, { status: 500 });
  }
}
