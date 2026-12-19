import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { RAZORPAY_KEY_SECRET } from '@/lib/constants';
import { razorpayInstance } from '@/lib/razorpay';
import { getPlanById, calculatePlanExpiry } from '@/lib/subscriptions/plans';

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
    if (!RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        { error: 'Payment verification is not configured on the server.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId, planType } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !userId || !planType) {
      return NextResponse.json({ error: 'Missing payment verification details.' }, { status: 400 });
    }

    const generatedSignature = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (generatedSignature !== razorpay_signature) {
      return NextResponse.json(
        { error: 'Payment verification failed. Signature mismatch.' },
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

    const paymentDetails = await razorpayInstance.payments.fetch(razorpay_payment_id);
    const contactStr = paymentDetails.contact ? String(paymentDetails.contact) : undefined;
    const phoneNumber = contactStr ? contactStr.replace(/^\+91/, '') : undefined;

    const plan = getPlanById(planType);
    const proValidUntil = plan
      ? calculatePlanExpiry(plan)
      : (() => {
          const d = new Date();
          d.setMonth(d.getMonth() + 1);
          return d;
        })();

    const userRef = db.collection('users').doc(userId);
    const userSnap = await userRef.get();
    const userData = userSnap.data();
    const userName = userData?.name || 'Student';

    let subscribedCategory = userData?.examCategory || 'MTS';
    if (planType === 'pa_monthly') subscribedCategory = 'PA';
    else if (planType === 'postman_monthly') subscribedCategory = 'POSTMAN';
    else if (planType === 'mts_monthly') subscribedCategory = 'MTS';

    // Preserve totalExamsTaken (do NOT reset student history!)
    const updateData: Record<string, any> = {
      isPro: true,
      proValidUntil,
      subscribedCategory,
      planTier: plan?.tier || 'pro',
      activePlanId: plan?.id || planType,
      lastPaymentId: razorpay_payment_id,
    };

    if (phoneNumber && !userData?.phone) {
      updateData.phone = phoneNumber;
    }

    await userRef.update(updateData);

    // Record immutable payment ledger entry for receipts, history, and reconciliation
    await paymentDocRef.set(
      {
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        userId,
        userName,
        planId: plan?.id || planType,
        planName: plan?.name || planType,
        amountInr: (Number(paymentDetails.amount) || 0) / 100,
        currency: paymentDetails.currency || 'INR',
        status: 'verified',
        source: 'checkout_verify',
        proValidUntil: proValidUntil.toISOString(),
        verifiedAt: new Date(),
      },
      { merge: true }
    );

    await createNotification(userId, userName, plan?.name || 'Pro');

    return NextResponse.json({
      status: 'success',
      message: 'Payment verified and account upgraded.',
      proValidUntil: proValidUntil.toISOString(),
      subscribedCategory,
    });
  } catch (error: any) {
    console.error('Error during payment verification:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred during payment verification.' },
      { status: 500 }
    );
  }
}
