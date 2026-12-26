import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { ADMIN_EMAILS } from '@/lib/constants';
import {
  BOOKSTORE_RESERVATION_TTL_MS,
  DEFAULT_SHIPPING_CONFIG,
  type BookOffer,
  type BookOrder,
  type BookOrderItemSnapshot,
  type BookProduct,
  type DeliveryAddress,
  type ShippingConfig,
} from '@/lib/bookstore/types';

export function isBookstoreAdmin(decoded: any): boolean {
  const emailLower = String(decoded?.email || '').toLowerCase();
  const isStagingAdmin =
    process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
  return Boolean(
    decoded?.admin === true ||
      isStagingAdmin ||
      (emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower))
  );
}

export function buildBookMediaUrl(objectKey?: string): string | undefined {
  const clean = String(objectKey || '').trim();
  if (!clean) return undefined;
  return `/api/bookstore/media?key=${encodeURIComponent(clean)}`;
}

export function validateIndianDeliveryAddress(addr: any): {
  ok: true;
  address: DeliveryAddress;
} | {
  ok: false;
  error: string;
} {
  if (!addr || typeof addr !== 'object') {
    return { ok: false, error: 'Delivery address is required.' };
  }
  const name = String(addr.name || '').trim();
  const mobile = String(addr.mobile || '').replace(/\D/g, '');
  const houseDetails = String(addr.houseDetails || '').trim();
  const street = String(addr.street || '').trim();
  const localityOrTown = String(addr.localityOrTown || '').trim();
  const district = String(addr.district || '').trim();
  const state = String(addr.state || '').trim();
  const pinCode = String(addr.pinCode || '').trim();
  const landmark = String(addr.landmark || '').trim();

  if (name.length < 2) return { ok: false, error: 'Customer full name is required.' };
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return { ok: false, error: 'Valid 10-digit Indian mobile number is required.' };
  }
  if (!houseDetails) return { ok: false, error: 'House / building details are required.' };
  if (!street) return { ok: false, error: 'Street / locality details are required.' };
  if (!localityOrTown) return { ok: false, error: 'Village or town name is required.' };
  if (!district) return { ok: false, error: 'District is required.' };
  if (!state) return { ok: false, error: 'State is required.' };
  if (!/^[1-9]\d{5}$/.test(pinCode)) {
    return { ok: false, error: 'Valid 6-digit Indian PIN code is required.' };
  }

  const cleanAddr: DeliveryAddress = {
    name,
    mobile,
    houseDetails,
    street,
    localityOrTown,
    district,
    state,
    pinCode,
    isDefault: Boolean(addr.isDefault),
  };
  if (addr.id) cleanAddr.id = String(addr.id);
  if (landmark) cleanAddr.landmark = landmark;

  return {
    ok: true,
    address: cleanAddr,
  };
}

export async function loadShippingConfigAdmin(db: Firestore): Promise<ShippingConfig> {
  const snap = await db.collection('bookstoreConfig').doc('shipping').get();
  if (!snap.exists) return DEFAULT_SHIPPING_CONFIG;
  return { ...DEFAULT_SHIPPING_CONFIG, ...(snap.data() as Partial<ShippingConfig>) };
}

export function computeShippingPaise(params: {
  config: ShippingConfig;
  subtotalAfterDiscountPaise: number;
  totalPackedWeightGrams: number;
  pinCode: string;
  manualAdjustmentPaise?: number;
}): { ok: true; shippingPaise: number } | { ok: false; code: string; error: string } {
  const { config, subtotalAfterDiscountPaise, totalPackedWeightGrams, pinCode, manualAdjustmentPaise = 0 } = params;

  if (Array.isArray(config.restrictedPinCodes) && config.restrictedPinCodes.includes(pinCode)) {
    return {
      ok: false,
      code: 'PIN_CODE_RESTRICTED',
      error: `Delivery is currently restricted for PIN code ${pinCode}.`,
    };
  }

  let baseShipping = 0;
  if (config.active) {
    if (
      config.freeShippingThresholdPaise > 0 &&
      subtotalAfterDiscountPaise >= config.freeShippingThresholdPaise
    ) {
      baseShipping = 0;
    } else if (config.method === 'flat') {
      baseShipping = Math.max(0, Math.round(config.flatRatePaise || 0));
    } else if (config.method === 'weight_based') {
      const weight = Math.max(0, totalPackedWeightGrams);
      if (weight <= 0) {
        baseShipping = 0;
      } else {
        baseShipping = Math.max(0, Math.round(config.weightBaseRatePaise || 0));
        const baseGrams = Math.max(1, config.weightBaseGrams || 500);
        if (weight > baseGrams && config.weightStepGrams > 0 && config.weightStepRatePaise > 0) {
          const extraSteps = Math.ceil((weight - baseGrams) / config.weightStepGrams);
          baseShipping += extraSteps * Math.round(config.weightStepRatePaise);
        }
      }
    } else if (config.method === 'free_above') {
      baseShipping =
        config.freeShippingThresholdPaise > 0 && subtotalAfterDiscountPaise >= config.freeShippingThresholdPaise
          ? 0
          : Math.max(0, Math.round(config.flatRatePaise || 0));
    }
  }

  const finalShipping = Math.max(0, baseShipping + Math.round(manualAdjustmentPaise || 0));
  return { ok: true, shippingPaise: finalShipping };
}

export async function validateAndApplyOffer(params: {
  db: Firestore;
  couponCode?: string;
  subtotalPaise: number;
  items: BookOrderItemSnapshot[];
}): Promise<{ ok: true; discountPaise: number; appliedCode: string | null } | { ok: false; code: string; error: string }> {
  const rawCode = String(params.couponCode || '').trim().toUpperCase();
  if (!rawCode) return { ok: true, discountPaise: 0, appliedCode: null };

  const snap = await params.db
    .collection('bookOffers')
    .where('code', '==', rawCode)
    .limit(1)
    .get();
  if (snap.empty) {
    return { ok: false, code: 'INVALID_COUPON', error: `Offer code "${rawCode}" was not found.` };
  }

  const offer = { id: snap.docs[0].id, ...(snap.docs[0].data() as any) } as BookOffer;
  if (!offer.active) {
    return { ok: false, code: 'COUPON_INACTIVE', error: 'This offer code is currently inactive.' };
  }
  if (offer.expiresAt && new Date(offer.expiresAt).getTime() <= Date.now()) {
    return { ok: false, code: 'COUPON_EXPIRED', error: 'This offer code has expired.' };
  }
  if (offer.usageLimit > 0 && (offer.usedCount || 0) >= offer.usageLimit) {
    return { ok: false, code: 'COUPON_LIMIT_REACHED', error: 'This offer code has reached its usage limit.' };
  }
  if (offer.minOrderPaise > 0 && params.subtotalPaise < offer.minOrderPaise) {
    return {
      ok: false,
      code: 'COUPON_MIN_ORDER',
      error: `Minimum order of INR ${(offer.minOrderPaise / 100).toFixed(0)} is required for ${rawCode}.`,
    };
  }

  let eligibleSubtotal = params.subtotalPaise;
  if (Array.isArray(offer.applicableBookIds) && offer.applicableBookIds.length > 0) {
    eligibleSubtotal = params.items
      .filter((it) => offer.applicableBookIds!.includes(it.bookId))
      .reduce((sum, it) => sum + it.unitPricePaise * it.quantity, 0);
    if (eligibleSubtotal <= 0) {
      return { ok: false, code: 'COUPON_NOT_APPLICABLE', error: 'This offer does not apply to the selected books.' };
    }
  }

  let discountPaise =
    offer.discountType === 'percentage'
      ? Math.round((eligibleSubtotal * Math.min(100, Math.max(0, offer.discountValue))) / 100)
      : Math.round(Math.max(0, offer.discountValue));

  if (offer.maxDiscountPaise && offer.maxDiscountPaise > 0) {
    discountPaise = Math.min(discountPaise, offer.maxDiscountPaise);
  }
  discountPaise = Math.min(discountPaise, eligibleSubtotal);

  return { ok: true, discountPaise, appliedCode: rawCode };
}

export function generateBookOrderRef(): string {
  const yr = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AKB-${yr}-${token}`;
}

/**
 * Atomically verifies published status + available stock across all items
 * and writes a bounded stock reservation. Prevents overselling and concurrent conflicts.
 */
export async function reserveBookStockTransaction(params: {
  db: Firestore;
  userId: string;
  orderRef: string;
  reservationId: string;
  requestedItems: Array<{ bookId: string; quantity: number }>;
}): Promise<{
  ok: true;
  items: BookOrderItemSnapshot[];
  subtotalPaise: number;
  totalPackedWeightGrams: number;
} | {
  ok: false;
  code: string;
  error: string;
  status: number;
}> {
  const { db, userId, orderRef, reservationId, requestedItems } = params;
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return { ok: false, code: 'EMPTY_CART', error: 'Your cart is empty.', status: 400 };
  }

  const nowMs = Date.now();
  const expiresAtIso = new Date(nowMs + BOOKSTORE_RESERVATION_TTL_MS).toISOString();

  // Release any expired reservations first so stale holds never block genuine stock
  const expiredSnap = await db
    .collection('bookStockReservations')
    .where('status', '==', 'reserved')
    .get();
  for (const resDoc of expiredSnap.docs) {
    const r = resDoc.data();
    if (r.expiresAt && new Date(r.expiresAt).getTime() <= nowMs) {
      await releaseBookStockReservation({ db, reservationId: resDoc.id, reason: 'expired_ttl' });
    }
  }

  return db.runTransaction(async (tx) => {
    const snapshots: BookOrderItemSnapshot[] = [];
    const bookUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; nextReserved: number }> = [];
    let subtotalPaise = 0;
    let totalPackedWeightGrams = 0;

    for (const reqItem of requestedItems) {
      const qty = Math.floor(Number(reqItem.quantity) || 0);
      if (qty <= 0 || qty > 50) {
        return { ok: false as const, code: 'INVALID_QUANTITY', error: 'Invalid book quantity requested.', status: 400 };
      }

      const bookRef = db.collection('books').doc(String(reqItem.bookId));
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists) {
        return { ok: false as const, code: 'BOOK_NOT_FOUND', error: 'Requested book was not found.', status: 404 };
      }

      const book = bookSnap.data() as BookProduct;
      if (book.status !== 'PUBLISHED') {
        return {
          ok: false as const,
          code: 'BOOK_UNAVAILABLE',
          error: `"${book.title}" is not currently available for purchase (${book.status}).`,
          status: 400,
        };
      }
      if (!Number.isFinite(book.sellingPricePaise) || book.sellingPricePaise <= 0) {
        return {
          ok: false as const,
          code: 'PRICE_UNCONFIGURED',
          error: `"${book.title}" does not have a valid selling price configured.`,
          status: 400,
        };
      }

      const stock = Math.max(0, Number(book.stockQuantity || 0));
      const reserved = Math.max(0, Number(book.reservedQuantity || 0));
      const available = stock - reserved;
      if (available < qty) {
        return {
          ok: false as const,
          code: 'INSUFFICIENT_STOCK',
          error:
            available <= 0
              ? `"${book.title}" is currently out of stock.`
              : `Only ${available} unit(s) of "${book.title}" are available right now.`,
          status: 409,
        };
      }

      bookUpdates.push({ ref: bookRef, nextReserved: reserved + qty });
      subtotalPaise += book.sellingPricePaise * qty;
      totalPackedWeightGrams += Math.max(0, Number(book.packedWeightGrams || 0)) * qty;
      snapshots.push({
        bookId: bookSnap.id,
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

    for (const u of bookUpdates) {
      tx.update(u.ref, { reservedQuantity: u.nextReserved, updatedAt: new Date().toISOString() });
    }

    tx.set(db.collection('bookStockReservations').doc(reservationId), {
      reservationId,
      orderRef,
      userId,
      items: snapshots.map((s) => ({ bookId: s.bookId, quantity: s.quantity, sku: s.sku })),
      status: 'reserved',
      expiresAt: expiresAtIso,
      createdAt: new Date().toISOString(),
    });

    return {
      ok: true as const,
      items: snapshots,
      subtotalPaise,
      totalPackedWeightGrams,
    };
  });
}

/**
 * Releases reserved stock when a payment fails or a checkout reservation expires.
 */
export async function releaseBookStockReservation(params: {
  db: Firestore;
  reservationId: string;
  reason: string;
}) {
  const { db, reservationId, reason } = params;
  const resRef = db.collection('bookStockReservations').doc(reservationId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(resRef);
    if (!snap.exists) return;
    const data = snap.data() as any;
    if (data.status !== 'reserved') return;

    const items = Array.isArray(data.items) ? data.items : [];
    for (const item of items) {
      const bookRef = db.collection('books').doc(String(item.bookId));
      const bookSnap = await tx.get(bookRef);
      if (bookSnap.exists) {
        const curReserved = Math.max(0, Number(bookSnap.data()?.reservedQuantity || 0));
        const qty = Math.max(0, Number(item.quantity || 0));
        tx.update(bookRef, {
          reservedQuantity: Math.max(0, curReserved - qty),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    tx.update(resRef, {
      status: reason === 'expired_ttl' ? 'expired' : 'released',
      releaseReason: reason,
      releasedAt: new Date().toISOString(),
    });
  });
}

/**
 * Idempotently commits a verified BOOK_ORDER payment:
 * - Deducts physical stock exactly once.
 * - Updates bookOrders/{orderRef} to PAID + CONFIRMED.
 * - Records payments/{paymentId} with orderType: 'BOOK_ORDER' (NEVER modifies course entitlements).
 */
export async function commitBookOrderPayment(params: {
  db: Firestore;
  orderRef: string;
  razorpayOrderId: string;
  paymentId: string;
  amountInPaise: number;
  source: string;
}) {
  const { db, orderRef, razorpayOrderId, paymentId, amountInPaise, source } = params;
  const nowIso = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const payRef = db.collection('payments').doc(paymentId);
    const paySnap = await tx.get(payRef);
    if (paySnap.exists && paySnap.data()?.status === 'verified') {
      return;
    }

    const orderDocRef = db.collection('bookOrders').doc(orderRef);
    const orderSnap = await tx.get(orderDocRef);
    if (!orderSnap.exists) {
      throw new Error(`Book order ${orderRef} not found.`);
    }
    const orderData = orderSnap.data() as BookOrder;
    const resRef = db.collection('bookStockReservations').doc(razorpayOrderId);
    const resSnap = await tx.get(resRef);
    const resData = resSnap.exists ? (resSnap.data() as any) : null;

    if (!orderData.stockDeducted) {
      for (const item of orderData.items || []) {
        const bookRef = db.collection('books').doc(item.bookId);
        const bookSnap = await tx.get(bookRef);
        if (bookSnap.exists) {
          const b = bookSnap.data() as BookProduct;
          const curStock = Math.max(0, Number(b.stockQuantity || 0));
          const curReserved = Math.max(0, Number(b.reservedQuantity || 0));
          const nextStock = Math.max(0, curStock - item.quantity);
          const nextReserved = resData?.status === 'reserved' ? Math.max(0, curReserved - item.quantity) : curReserved;
          tx.update(bookRef, {
            stockQuantity: nextStock,
            reservedQuantity: nextReserved,
            status: nextStock === 0 && b.status === 'PUBLISHED' ? 'OUT_OF_STOCK' : b.status,
            updatedAt: nowIso,
          });
          tx.set(db.collection('bookInventoryLogs').doc(), {
            bookId: item.bookId,
            sku: item.sku,
            delta: -item.quantity,
            previousStock: curStock,
            newStock: nextStock,
            reason: `Verified payment ${paymentId} for order ${orderRef}`,
            orderRef,
            createdAt: nowIso,
          });
        }
      }
    }

    if (resSnap.exists && resData?.status === 'reserved') {
      tx.update(resRef, { status: 'committed', committedAt: nowIso, paymentId });
    }

    const nextHistory = [
      ...(Array.isArray(orderData.statusHistory) ? orderData.statusHistory : []),
      {
        type: 'PAYMENT' as const,
        status: 'PAID',
        note: `Payment verified (${source}) — ${paymentId}`,
        actor: source,
        at: nowIso,
      },
      {
        type: 'FULFILMENT' as const,
        status: 'CONFIRMED',
        note: 'Order confirmed and queued for packing.',
        actor: source,
        at: nowIso,
      },
    ];

    tx.update(orderDocRef, {
      paymentStatus: 'PAID',
      fulfilmentStatus: orderData.fulfilmentStatus === 'AWAITING_PROCESSING' ? 'CONFIRMED' : orderData.fulfilmentStatus,
      razorpayPaymentId: paymentId,
      stockDeducted: true,
      statusHistory: nextHistory,
      updatedAt: nowIso,
    });

    if (orderData.appliedCouponCode) {
      const offerSnap = await db
        .collection('bookOffers')
        .where('code', '==', orderData.appliedCouponCode)
        .limit(1)
        .get();
      if (!offerSnap.empty) {
        const offerRef = offerSnap.docs[0].ref;
        const usedCount = Number(offerSnap.docs[0].data()?.usedCount || 0);
        tx.update(offerRef, { usedCount: usedCount + 1 });
      }
    }

    tx.set(
      payRef,
      {
        paymentId,
        orderId: razorpayOrderId,
        orderRef,
        orderType: 'BOOK_ORDER',
        userId: orderData.userId,
        userName: orderData.deliveryAddress?.name || 'Bookstore Customer',
        planId: orderRef,
        planName: `Anjalkaran Bookstore Order ${orderRef}`,
        amountInPaise,
        amountInr: amountInPaise / 100,
        currency: 'INR',
        status: 'verified',
        source,
        verifiedAt: new Date(),
        createdAt: new Date(),
      },
      { merge: true }
    );
  });
}
