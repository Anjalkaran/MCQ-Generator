import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { razorpayInstance } from '@/lib/razorpay';
import {
  buildBookMediaUrl,
  computeShippingPaise,
  generateBookOrderRef,
  loadShippingConfigAdmin,
  releaseBookStockReservation,
  reserveBookStockTransaction,
  validateAndApplyOffer,
  validateIndianDeliveryAddress,
} from '@/lib/bookstore/server';
import type { BookOrder, BookProduct } from '@/lib/bookstore/types';
import { loadLaunchControlsAdmin } from '@/lib/launch-controls-server';
import { getOfferingStatusForExams } from '@/lib/launch-controls';

export const runtime = 'nodejs';

/**
 * Authenticated Bookstore Quote & Checkout Order Creation API.
 * - mode: 'quote' -> computes authoritative subtotal, coupon discount, shipping, and stock check without creating an order.
 * - mode: 'create_order' -> validates Indian delivery address, atomically reserves stock, creates Razorpay order (orderType: BOOK_ORDER),
 *   and persists immutable purchase snapshot in `bookOrders/{orderRef}` + `paymentOrders/{razorpayOrderId}`.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return NextResponse.json({ error: 'Please sign in to complete your book order.' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      mode = 'create_order',
      items,
      couponCode,
      deliveryAddress,
      clientTotalPaise,
    } = body as {
      mode?: 'quote' | 'create_order';
      items?: Array<{ bookId: string; quantity: number }>;
      couponCode?: string;
      deliveryAddress?: any;
      clientTotalPaise?: number;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ code: 'EMPTY_CART', error: 'Your shopping cart is empty.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const shippingConfig = await loadShippingConfigAdmin(db);

    if (mode === 'quote') {
      const quoteItems: any[] = [];
      let subtotalPaise = 0;
      let totalPackedWeightGrams = 0;

      for (const reqItem of items) {
        const qty = Math.floor(Number(reqItem.quantity) || 0);
        if (qty <= 0) return NextResponse.json({ error: 'Invalid quantity.' }, { status: 400 });
        const snap = await db.collection('books').doc(String(reqItem.bookId)).get();
        if (!snap.exists) return NextResponse.json({ error: 'Book not found.' }, { status: 404 });
        const book = snap.data() as BookProduct;
        if (book.status !== 'PUBLISHED') {
          return NextResponse.json({ code: 'BOOK_UNAVAILABLE', error: `"${book.title}" is not available.` }, { status: 400 });
        }
        const available = Math.max(0, Number(book.stockQuantity || 0) - Number(book.reservedQuantity || 0));
        if (available < qty) {
          return NextResponse.json({ code: 'INSUFFICIENT_STOCK', error: `Only ${available} unit(s) of "${book.title}" available.` }, { status: 409 });
        }
        subtotalPaise += book.sellingPricePaise * qty;
        totalPackedWeightGrams += Math.max(0, Number(book.packedWeightGrams || 0)) * qty;
        quoteItems.push({
          bookId: snap.id,
          sku: book.sku,
          title: book.title,
          edition: book.edition,
          language: book.language,
          unitPricePaise: book.sellingPricePaise,
          mrpPaise: book.mrpPaise || book.sellingPricePaise,
          quantity: qty,
          packedWeightGrams: Math.max(0, Number(book.packedWeightGrams || 0)),
          frontCoverUrl: book.frontCoverUrl || buildBookMediaUrl(book.frontCoverKey),
        });
      }

      const offerCheck = await validateAndApplyOffer({ db, couponCode, subtotalPaise, items: quoteItems });
      if (!offerCheck.ok) {
        return NextResponse.json({ code: offerCheck.code, error: offerCheck.error }, { status: 400 });
      }

      const pin = String(deliveryAddress?.pinCode || '').trim();
      const shipCheck = computeShippingPaise({
        config: shippingConfig,
        subtotalAfterDiscountPaise: Math.max(0, subtotalPaise - offerCheck.discountPaise),
        totalPackedWeightGrams,
        pinCode: pin,
      });
      if (!shipCheck.ok) {
        return NextResponse.json({ code: shipCheck.code, error: shipCheck.error }, { status: 400 });
      }

      const totalAmountPaise = Math.max(0, subtotalPaise - offerCheck.discountPaise + shipCheck.shippingPaise);
      return NextResponse.json({
        quote: {
          items: quoteItems,
          subtotalPaise,
          discountPaise: offerCheck.discountPaise,
          appliedCouponCode: offerCheck.appliedCode,
          shippingPaise: shipCheck.shippingPaise,
          totalPackedWeightGrams,
          totalAmountPaise,
        },
      });
    }

    // Create Order Flow
    const launchControls = await loadLaunchControlsAdmin(db);
    const bookSalesStatus = getOfferingStatusForExams(launchControls.printedBookSales, []);
    if (bookSalesStatus !== 'OPEN') {
      return NextResponse.json(
        {
          code: 'BOOK_SALES_COMING_SOON',
          availability: bookSalesStatus,
          error: 'Printed book sales are coming soon. Register your interest at /book-request.',
        },
        { status: 403 }
      );
    }

    const isStaging =
      process.env.NEXT_PUBLIC_APP_ENV === 'staging' || process.env.APP_ENV === 'staging';
    const configuredKeyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
    if (isStaging && configuredKeyId.startsWith('rzp_live_')) {
      return NextResponse.json(
        { code: 'LIVE_KEY_FORBIDDEN_IN_STAGING', error: 'Staging forbids rzp_live_* credentials.' },
        { status: 403 }
      );
    }

    const addrCheck = validateIndianDeliveryAddress(deliveryAddress);
    if (!addrCheck.ok) {
      return NextResponse.json({ code: 'INVALID_ADDRESS', error: addrCheck.error }, { status: 400 });
    }

    const orderRef = generateBookOrderRef();
    const tempReservationId = `pending_${orderRef}`;

    const reserveRes = await reserveBookStockTransaction({
      db,
      userId: decoded.uid,
      orderRef,
      reservationId: tempReservationId,
      requestedItems: items,
    });

    if (!reserveRes.ok) {
      return NextResponse.json({ code: reserveRes.code, error: reserveRes.error }, { status: reserveRes.status });
    }

    try {
      const offerCheck = await validateAndApplyOffer({
        db,
        couponCode,
        subtotalPaise: reserveRes.subtotalPaise,
        items: reserveRes.items,
      });
      if (!offerCheck.ok) {
        await releaseBookStockReservation({ db, reservationId: tempReservationId, reason: offerCheck.code });
        return NextResponse.json({ code: offerCheck.code, error: offerCheck.error }, { status: 400 });
      }

      const shipCheck = computeShippingPaise({
        config: shippingConfig,
        subtotalAfterDiscountPaise: Math.max(0, reserveRes.subtotalPaise - offerCheck.discountPaise),
        totalPackedWeightGrams: reserveRes.totalPackedWeightGrams,
        pinCode: addrCheck.address.pinCode,
      });
      if (!shipCheck.ok) {
        await releaseBookStockReservation({ db, reservationId: tempReservationId, reason: shipCheck.code });
        return NextResponse.json({ code: shipCheck.code, error: shipCheck.error }, { status: 400 });
      }

      const totalAmountPaise = Math.max(
        0,
        reserveRes.subtotalPaise - offerCheck.discountPaise + shipCheck.shippingPaise
      );
      if (totalAmountPaise <= 0) {
        await releaseBookStockReservation({ db, reservationId: tempReservationId, reason: 'zero_total' });
        return NextResponse.json({ error: 'Order total must be greater than zero.' }, { status: 400 });
      }

      if (typeof clientTotalPaise === 'number' && clientTotalPaise !== totalAmountPaise) {
        await releaseBookStockReservation({ db, reservationId: tempReservationId, reason: 'tampered_amount' });
        return NextResponse.json(
          { code: 'TAMPERED_AMOUNT', error: 'Client total does not match server-calculated book order total.' },
          { status: 400 }
        );
      }

      const rzpOrder = await razorpayInstance.orders.create({
        amount: totalAmountPaise,
        currency: 'INR',
        receipt: orderRef,
        notes: {
          orderType: 'BOOK_ORDER',
          orderRef,
          userId: decoded.uid,
          couponCode: offerCheck.appliedCode || '',
          itemCount: String(reserveRes.items.length),
        },
      });

      // Re-key reservation to Razorpay order ID for seamless webhook/verify lookup
      const tempSnap = await db.collection('bookStockReservations').doc(tempReservationId).get();
      if (tempSnap.exists) {
        await db.collection('bookStockReservations').doc(rzpOrder.id).set({
          ...(tempSnap.data() as any),
          reservationId: rzpOrder.id,
        });
        await db.collection('bookStockReservations').doc(tempReservationId).delete();
      }

      const nowIso = new Date().toISOString();
      const bookOrderDoc: BookOrder = {
        id: orderRef,
        orderRef,
        orderType: 'BOOK_ORDER',
        userId: decoded.uid,
        customerEmail: String(decoded.email || ''),
        items: reserveRes.items,
        subtotalPaise: reserveRes.subtotalPaise,
        discountPaise: offerCheck.discountPaise,
        appliedCouponCode: offerCheck.appliedCode,
        shippingPaise: shipCheck.shippingPaise,
        manualShippingAdjustmentPaise: 0,
        totalAmountPaise,
        totalPackedWeightGrams: reserveRes.totalPackedWeightGrams,
        deliveryAddress: addrCheck.address,
        paymentStatus: 'PENDING',
        fulfilmentStatus: 'AWAITING_PROCESSING',
        razorpayOrderId: rzpOrder.id,
        dispatchDetails: null,
        statusHistory: [
          {
            type: 'PAYMENT',
            status: 'PENDING',
            note: `Order ${orderRef} created with Razorpay order ${rzpOrder.id}`,
            actor: decoded.uid,
            at: nowIso,
          },
        ],
        stockDeducted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await Promise.all([
        db.collection('bookOrders').doc(orderRef).set(JSON.parse(JSON.stringify(bookOrderDoc))),
        db.collection('paymentOrders').doc(rzpOrder.id).set(JSON.parse(JSON.stringify({
          orderId: rzpOrder.id,
          orderRef,
          orderType: 'BOOK_ORDER',
          userId: decoded.uid,
          amountInPaise: totalAmountPaise,
          subtotalPaise: reserveRes.subtotalPaise,
          discountPaise: offerCheck.discountPaise,
          shippingPaise: shipCheck.shippingPaise,
          appliedCouponCode: offerCheck.appliedCode,
          items: reserveRes.items,
          currency: 'INR',
          status: 'created',
          createdAt: nowIso,
        }))),
      ]);

      return NextResponse.json({
        orderRef,
        orderType: 'BOOK_ORDER',
        razorpayOrder: rzpOrder,
        keyId: configuredKeyId,
        bookOrder: bookOrderDoc,
      });
    } catch (innerErr: any) {
      await releaseBookStockReservation({ db, reservationId: tempReservationId, reason: 'order_creation_failed' });
      throw innerErr;
    }
  } catch (error: any) {
    console.error('POST /api/bookstore/checkout error:', error);
    return NextResponse.json({ error: error?.message || 'Unable to process book checkout.' }, { status: 500 });
  }
}
