import { NextRequest, NextResponse } from 'next/server';
import { razorpayInstance } from '@/lib/razorpay';
import { getPlanById } from '@/lib/subscriptions/plans';
import crypto from 'crypto';

export const runtime = 'nodejs';

/**
 * Hardened Razorpay Order Creation API.
 * Derives authoritative pricing strictly on the server from SUBSCRIPTION_PLANS;
 * never trusts client-supplied amount.
 */
export async function POST(req: NextRequest) {
  try {
    // Hardened Staging Guardrail: NEVER allow accidental Razorpay live keys in staging!
    const isStaging =
      process.env.NEXT_PUBLIC_APP_ENV === 'staging' || process.env.APP_ENV === 'staging';
    const configuredKeyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
    if (isStaging && configuredKeyId.startsWith('rzp_live_')) {
      return NextResponse.json(
        {
          code: 'LIVE_KEY_FORBIDDEN_IN_STAGING',
          error: 'Staging environment strictly forbids rzp_live_* credentials. Configure Razorpay Test Mode keys (rzp_test_*).',
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { userId, planType } = body;

    if (!userId || !planType) {
      return NextResponse.json(
        { error: 'User ID and plan type are required.' },
        { status: 400 }
      );
    }

    const plan = getPlanById(planType);
    // In production, ONLY live plans (existing ₹99 / ₹199 Pro) are allowed.
    // In isolated staging test-mode ONLY, allow `premium_30d` so Premium video entitlement can be tested without activating Premium production pricing.
    const isAllowedInEnv = Boolean(plan && plan.priceInr > 0 && (plan.isLive || (isStaging && plan.id === 'premium_30d')));
    if (!plan || !isAllowedInEnv) {
      return NextResponse.json(
        { error: 'Selected subscription plan is not currently available for checkout.' },
        { status: 400 }
      );
    }

    const amountInPaise = Math.round(plan.priceInr * 100);
    const receiptId = `receipt_${String(userId).slice(0, 6)}_${crypto.randomBytes(4).toString('hex')}`;

    const options = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: receiptId,
      notes: {
        userId: String(userId),
        planType: plan.id,
        planTier: plan.tier,
      },
    };

    const order = await razorpayInstance.orders.create(options);
    return NextResponse.json(order);
  } catch (error: any) {
    console.error('Razorpay order creation error:', error);
    const errorMessage =
      error.error?.description ||
      error.message ||
      'An unknown error occurred while creating the payment order.';
    return NextResponse.json(
      { error: `Failed to create payment order: ${errorMessage}` },
      { status: 500 }
    );
  }
}
