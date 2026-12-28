import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { RAZORPAY_KEY_SECRET } from '@/lib/constants';
import { razorpayInstance } from '@/lib/razorpay';
import { getPlanById } from '@/lib/subscriptions/plans';
import { getCoursePackageById } from '@/lib/subscriptions/course-catalog';
import { activatePackageEntitlements } from '@/lib/subscriptions/activation';
import { commitBookOrderPayment } from '@/lib/bookstore/server';

export const runtime = 'nodejs';

async function createNotification(userId: string, userName: string, planName: string) {
  try {
    const db = getFirebaseDb();
    await db.collection('notifications').add({
      userId,
      userName,
      message: `${userName} upgraded to ${planName} via verified payment.`,
      createdAt: new Date(),
      isRead: false,
    });
  } catch (error) {
    console.error('Failed to create admin notification for upgrade:', error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      return NextResponse.json(
        { error: 'Payment verification is not configured on the server.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId, planType } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !userId || !planType) {
      return NextResponse.json({ error: 'Missing payment verification details.' }, { status: 400 });
    }

    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature).trim(), 'utf8');
    const expBuf = Buffer.from(generatedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json(
        { code: 'INVALID_PAYMENT_SIGNATURE', error: 'Payment verification failed. Signature mismatch.' },
        { status: 400 }
      );
    }

    const db = getFirebaseDb();

    // Idempotency check: prevent duplicate activation for the same payment ID
    const paymentDocRef = db.collection('payments').doc(razorpay_payment_id);
    const existingPayment = await paymentDocRef.get();
    if (existingPayment.exists && existingPayment.data()?.status === 'verified') {
      return NextResponse.json({
        status: 'success',
        idempotent: true,
        message: 'Payment already verified.',
        proValidUntil: existingPayment.data()?.proValidUntil,
      });
    }

    const catalogPkg = getCoursePackageById(planType);
    const legacyPlan = catalogPkg ? undefined : getPlanById(planType);
    const orderSnap = await db.collection('paymentOrders').doc(razorpay_order_id).get();
    const snapshot = orderSnap.exists ? (orderSnap.data() as Record<string, any>) : null;

    const expectedAmountInPaise = snapshot?.amountInPaise
      ? Number(snapshot.amountInPaise)
      : catalogPkg
      ? catalogPkg.priceInPaise
      : legacyPlan && legacyPlan.priceInr > 0
      ? Math.round(legacyPlan.priceInr * 100)
      : 0;

    if (!expectedAmountInPaise) {
      return NextResponse.json({ code: 'INVALID_PLAN', error: 'Invalid subscription package.' }, { status: 400 });
    }

    // Server-side authoritative Razorpay Order + Payment verification (amount, currency, status, ownership)
    const [orderDetails, paymentDetails] = await Promise.all([
      razorpayInstance.orders.fetch(razorpay_order_id),
      razorpayInstance.payments.fetch(razorpay_payment_id),
    ]);

    if (paymentDetails.order_id && paymentDetails.order_id !== razorpay_order_id) {
      return NextResponse.json(
        { code: 'ORDER_MISMATCH', error: 'Payment does not belong to the specified order.' },
        { status: 403 }
      );
    }

    const orderOwnerId = String((orderDetails as any)?.notes?.userId || (paymentDetails as any)?.notes?.userId || '');
    if (orderOwnerId && orderOwnerId !== String(userId)) {
      return NextResponse.json(
        { code: 'ORDER_OWNERSHIP_MISMATCH', error: 'Order ownership mismatch.' },
        { status: 403 }
      );
    }

    const orderPlanType = String((orderDetails as any)?.notes?.planType || (orderDetails as any)?.notes?.packageId || '');
    if (orderPlanType && orderPlanType !== planType) {
      return NextResponse.json(
        { code: 'PLAN_MISMATCH', error: 'Order plan does not match requested plan.' },
        { status: 400 }
      );
    }

    if (Number(paymentDetails.amount) !== expectedAmountInPaise || String(paymentDetails.currency || '').toUpperCase() !== 'INR') {
      return NextResponse.json(
        { code: 'AMOUNT_MISMATCH', error: 'Verified payment amount or currency does not match authoritative plan price.' },
        { status: 400 }
      );
    }

    if (paymentDetails.status !== 'captured' && paymentDetails.status !== 'authorized') {
      return NextResponse.json(
        { code: 'PAYMENT_NOT_CAPTURED', error: `Payment status is '${paymentDetails.status}', cannot activate subscription.` },
        { status: 400 }
      );
    }

    const contactStr = paymentDetails.contact ? String(paymentDetails.contact) : undefined;
    const phoneNumber = contactStr ? contactStr.replace(/^\+91/, '') : undefined;

    if (snapshot?.orderType === 'BOOK_ORDER' || String((orderDetails as any)?.notes?.orderType || '') === 'BOOK_ORDER') {
      const orderRef = String(snapshot?.orderRef || (orderDetails as any)?.notes?.orderRef || planType);
      await commitBookOrderPayment({
        db,
        orderRef,
        razorpayOrderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        amountInPaise: Number(paymentDetails.amount),
        source: 'razorpay_verify',
      });
      return NextResponse.json({
        status: 'success',
        orderType: 'BOOK_ORDER',
        orderRef,
        message: `Payment verified for Bookstore order ${orderRef}.`,
      });
    }

    const activation = await activatePackageEntitlements({
      db,
      userId,
      packageId: planType,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      amountInPaise: Number(paymentDetails.amount),
      source: 'razorpay_verify',
      phoneNumber,
      snapshot,
    });

    return NextResponse.json({
      status: 'success',
      message: `Payment verified and ${activation.planName} activated.`,
      proValidUntil: activation.proValidUntil,
      includedExams: activation.includedExams,
      courseType: activation.courseType,
    });
  } catch (error: any) {
    console.error('Error during payment verification:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred during payment verification.' },
      { status: 500 }
    );
  }
}
