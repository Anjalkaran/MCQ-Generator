import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { RAZORPAY_WEBHOOK_SECRET } from '@/lib/constants';
import { activatePackageEntitlements, reconcileRefundEntitlements } from '@/lib/subscriptions/activation';
import { releaseUpgradeReservation } from '@/lib/subscriptions/upgrades';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { error: 'Razorpay webhook secret is not configured on this server.' },
        { status: 503 }
      );
    }

    const rawBody = await req.text();
    const signature = (req.headers.get('x-razorpay-signature') || '').trim();

    if (!signature) {
      return NextResponse.json({ error: 'Missing x-razorpay-signature header' }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      console.error('Webhook signature mismatch');
      return NextResponse.json({ error: 'Signature mismatch' }, { status: 401 });
    }

    const body = JSON.parse(rawBody);
    const event = body.event;
    const db = getFirebaseDb();

    if (event === 'payment.captured' || event === 'order.paid') {
      const payment = body.payload?.payment?.entity;
      const order = body.payload?.order?.entity;
      if (!payment?.id) {
        return NextResponse.json({ status: 'ignored', message: 'Missing payment entity' });
      }

      const notes = { ...(order?.notes || {}), ...(payment.notes || {}) };
      const userId = notes.userId;
      const planType = notes.packageId || notes.planType;

      if (!userId) {
        return NextResponse.json({ status: 'ignored', message: 'No userId in notes' });
      }

      // Idempotent webhook processing
      const paymentRef = db.collection('payments').doc(payment.id);
      const existing = await paymentRef.get();
      if (existing.exists && existing.data()?.status === 'verified') {
        return NextResponse.json({ status: 'success', idempotent: true });
      }

      const orderId = payment.order_id || '';
      const orderSnap = orderId ? await db.collection('paymentOrders').doc(orderId).get() : null;
      const snapshot = orderSnap?.exists ? (orderSnap.data() as Record<string, any>) : null;

      await activatePackageEntitlements({
        db,
        userId,
        packageId: planType || 'mts_monthly',
        paymentId: payment.id,
        orderId,
        amountInPaise: Number(payment.amount) || 0,
        source: 'razorpay_webhook',
        snapshot,
      });

      await db.collection('paymentEvents').add({
        event,
        paymentId: payment.id,
        userId,
        receivedAt: new Date(),
      });

      return NextResponse.json({ status: 'success', message: 'Entitlements activated via webhook' });
    }

    if (event === 'payment.failed') {
      const payment = body.payload?.payment?.entity;
      if (payment?.id) {
        const userId = payment.notes?.userId || null;
        await db.collection('payments').doc(payment.id).set(
          {
            paymentId: payment.id,
            orderId: payment.order_id || '',
            userId,
            amountInr: (Number(payment.amount) || 0) / 100,
            currency: payment.currency || 'INR',
            status: 'failed',
            errorCode: payment.error_code || null,
            errorDescription: payment.error_description || null,
            source: 'razorpay_webhook',
            updatedAt: new Date(),
          },
          { merge: true }
        );
        if (payment.order_id) {
          await releaseUpgradeReservation({ db, orderId: payment.order_id, reason: 'payment_failed' });
        }
        await db.collection('paymentEvents').add({
          event,
          paymentId: payment.id,
          userId,
          receivedAt: new Date(),
        });
      }
      return NextResponse.json({ status: 'recorded', event });
    }

    if (event === 'refund.created' || event === 'refund.processed' || event === 'payment.refunded') {
      const payment = body.payload?.payment?.entity;
      const refund = body.payload?.refund?.entity;
      const paymentId = payment?.id || refund?.payment_id;
      if (paymentId) {
        const res = await reconcileRefundEntitlements({
          db,
          paymentId,
          refundId: refund?.id || '',
          amountInPaise: Number(refund?.amount || payment?.amount || 0),
        });
        if (payment.order_id) {
          await releaseUpgradeReservation({ db, orderId: payment.order_id, reason: 'payment_failed' });
        }
        await db.collection('paymentEvents').add({
          event,
          paymentId,
          refundId: refund?.id || null,
          ...res,
          receivedAt: new Date(),
        });
      }
      return NextResponse.json({ status: 'recorded', event });
    }

    return NextResponse.json({ status: 'ignored', message: 'Unhandled event type' });
  } catch (error: any) {
    console.error('Error handling Razorpay webhook:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
