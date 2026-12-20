import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { RAZORPAY_WEBHOOK_SECRET } from '@/lib/constants';
import { getPlanById, calculatePlanExpiry } from '@/lib/subscriptions/plans';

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
      const planType = notes.planType;

      if (!userId) {
        return NextResponse.json({ status: 'ignored', message: 'No userId in notes' });
      }

      // Idempotent webhook processing
      const paymentRef = db.collection('payments').doc(payment.id);
      const existing = await paymentRef.get();
      if (existing.exists && existing.data()?.status === 'verified') {
        return NextResponse.json({ status: 'success', idempotent: true });
      }

      const userRef = db.collection('users').doc(userId);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }

      const userData = userSnap.data() || {};
      const userName = userData.name || 'Student';
      const plan = getPlanById(planType);
      const proValidUntil = plan
        ? calculatePlanExpiry(plan)
        : (() => {
            const d = new Date();
            d.setMonth(d.getMonth() + 1);
            return d;
          })();

      let subscribedCategory = userData.examCategory || 'MTS';
      if (planType === 'pa_monthly') subscribedCategory = 'PA';
      else if (planType === 'postman_monthly') subscribedCategory = 'POSTMAN';
      else if (planType === 'mts_monthly') subscribedCategory = 'MTS';

      await userRef.update({
        isPro: true,
        proValidUntil,
        subscribedCategory,
        planTier: plan?.tier || 'pro',
        activePlanId: plan?.id || planType || 'mts_monthly',
        lastPaymentId: payment.id,
      });

      await paymentRef.set(
        {
          paymentId: payment.id,
          orderId: payment.order_id || '',
          userId,
          userName,
          planId: plan?.id || planType || 'mts_monthly',
          planName: plan?.name || planType || 'Pro',
          amountInr: (Number(payment.amount) || 0) / 100,
          currency: payment.currency || 'INR',
          status: 'verified',
          source: 'razorpay_webhook',
          proValidUntil: proValidUntil.toISOString(),
          verifiedAt: new Date(),
        },
        { merge: true }
      );

      await db.collection('paymentEvents').add({
        event,
        paymentId: payment.id,
        userId,
        receivedAt: new Date(),
      });

      await db.collection('notifications').add({
        userId,
        userName,
        message: `${userName} upgraded to ${plan?.name || 'Pro'} via Razorpay Webhook.`,
        createdAt: new Date(),
        isRead: false,
      });

      return NextResponse.json({ status: 'success', message: 'User upgraded successfully' });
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
        await db.collection('paymentEvents').add({
          event,
          paymentId: payment.id,
          userId,
          receivedAt: new Date(),
        });
      }
      return NextResponse.json({ status: 'recorded', event });
    }

    if (event === 'refund.created' || event === 'payment.refunded') {
      const payment = body.payload?.payment?.entity;
      const refund = body.payload?.refund?.entity;
      const paymentId = payment?.id || refund?.payment_id;
      if (paymentId) {
        const paymentRef = db.collection('payments').doc(paymentId);
        const paySnap = await paymentRef.get();
        const userId = paySnap.data()?.userId || payment?.notes?.userId || null;
        await paymentRef.set(
          {
            status: 'refunded',
            refundId: refund?.id || null,
            refundedAt: new Date(),
            source: 'razorpay_webhook',
          },
          { merge: true }
        );
        if (userId) {
          const userRef = db.collection('users').doc(userId);
          const userSnap = await userRef.get();
          if (userSnap.exists && userSnap.data()?.lastPaymentId === paymentId) {
            await userRef.update({
              isPro: false,
              planTier: 'free',
              proValidUntil: new Date(),
            });
          }
        }
        await db.collection('paymentEvents').add({
          event,
          paymentId,
          refundId: refund?.id || null,
          userId,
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
