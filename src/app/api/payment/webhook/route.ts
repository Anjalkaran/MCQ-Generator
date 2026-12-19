import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { RAZORPAY_WEBHOOK_SECRET } from '@/lib/constants';
import { getPlanById, calculatePlanExpiry } from '@/lib/subscriptions/plans';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    if (!RAZORPAY_WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
    }

    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing Razorpay signature' }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (signature !== expectedSignature) {
      console.error('Webhook signature mismatch');
      return NextResponse.json({ error: 'Signature mismatch' }, { status: 400 });
    }

    const body = JSON.parse(rawBody);
    const event = body.event;
    const db = getFirebaseDb();

    if (event === 'payment.captured') {
      const payment = body.payload?.payment?.entity;
      if (!payment?.id) {
        return NextResponse.json({ status: 'ignored', message: 'Missing payment entity' });
      }

      const notes = payment.notes || {};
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

    return NextResponse.json({ status: 'ignored', message: 'Unhandled event type' });
  } catch (error: any) {
    console.error('Error handling Razorpay webhook:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
