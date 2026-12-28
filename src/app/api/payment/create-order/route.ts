import { NextRequest, NextResponse } from 'next/server';
import { razorpayInstance } from '@/lib/razorpay';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { getPlanById } from '@/lib/subscriptions/plans';
import {
  getCoursePackageById,
  resolveApprovedPackage,
  type CoursePackageConfig,
  type CourseType,
} from '@/lib/subscriptions/course-catalog';
import { loadExamCyclesAdmin } from '@/lib/subscriptions/activation';
import { computeUpgradeQuote, reserveUpgradeCredit } from '@/lib/subscriptions/upgrades';
import { loadLaunchControlsAdmin } from '@/lib/launch-controls-server';
import { getOfferingStatusForExams } from '@/lib/launch-controls';
import crypto from 'crypto';

export const runtime = 'nodejs';

/**
 * Hardened Razorpay Order Creation API.
 * - Resolves authoritative pricing strictly on the server from Course Pricing Master (or legacy SUBSCRIPTION_PLANS).
 * - Blocks Inspector of Posts (IP) course purchases ("Coming Soon") on the server.
 * - Rejects tampered client-supplied amounts.
 * - Persists an immutable Purchase Snapshot in `paymentOrders/{orderId}` before checkout.
 */
export async function POST(req: NextRequest) {
  try {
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
    const { userId, planType, packageId, courseType, exams, amount, amountInPaise: clientPaise, isUpgrade } = body as {
      userId?: string;
      planType?: string;
      packageId?: string;
      courseType?: CourseType;
      exams?: string[];
      amount?: number;
      amountInPaise?: number;
      isUpgrade?: boolean;
    };

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
    }

    let resolvedPkg: CoursePackageConfig | undefined;
    let resolvedId = String(packageId || planType || '').trim();

    if (courseType && Array.isArray(exams)) {
      const check = resolveApprovedPackage(courseType, exams);
      if (!check.ok) {
        return NextResponse.json({ code: check.code, error: check.error }, { status: 400 });
      }
      resolvedPkg = check.pkg;
      resolvedId = check.pkg.id;
    } else if (resolvedId) {
      if (/\bip\b|group_?b/i.test(resolvedId)) {
        return NextResponse.json(
          {
            code: 'IP_COURSE_COMING_SOON',
            error: 'Inspector of Posts (IP) courses are Coming Soon and are not available for purchase.',
          },
          { status: 400 }
        );
      }
      resolvedPkg = getCoursePackageById(resolvedId);
    }

    // In staging, allow all 14 approved Course Packages + approved Test Batch -> Complete Course upgrades.
    // In production, keep existing ₹99 / ₹199 live plans untouched unless explicitly approved.
    if (resolvedPkg && isStaging) {
      const db = getFirebaseDb();
      const launchControls = await loadLaunchControlsAdmin(db);
      const offeringMap =
        resolvedPkg.courseType === 'complete' ? launchControls.completeCourse : launchControls.testBatch;
      const availability = getOfferingStatusForExams(offeringMap, resolvedPkg.includedExams);
      if (availability !== 'OPEN') {
        return NextResponse.json(
          {
            code: resolvedPkg.courseType === 'complete' ? 'COMPLETE_COURSE_COMING_SOON' : 'REGISTRATION_NOT_OPEN',
            availability,
            error:
              availability === 'COMING_SOON'
                ? `${resolvedPkg.courseType === 'complete' ? 'Complete Course' : 'Course'} registration is opening soon.`
                : 'Registration for this course is temporarily closed.',
          },
          { status: 403 }
        );
      }

      let expectedPaise = resolvedPkg.priceInPaise;
      let upgradeQuote: Awaited<ReturnType<typeof computeUpgradeQuote>> | null = null;

      if (isUpgrade) {
        upgradeQuote = await computeUpgradeQuote({ db, userId: String(userId), targetPackageId: resolvedPkg.id });
        if (!upgradeQuote.eligible) {
          return NextResponse.json(
            { code: upgradeQuote.reasonCode || 'UPGRADE_NOT_ELIGIBLE', error: upgradeQuote.reason || 'Upgrade not eligible.' },
            { status: upgradeQuote.reasonCode === 'CROSS_ACCOUNT_PAYMENT_DENIED' ? 403 : 400 }
          );
        }
        expectedPaise = upgradeQuote.finalPayablePaise;
      }

      if (typeof clientPaise === 'number' && clientPaise !== expectedPaise) {
        return NextResponse.json(
          { code: 'TAMPERED_AMOUNT', error: 'Client amount does not match authoritative package price.' },
          { status: 400 }
        );
      }
      if (typeof amount === 'number' && Math.round(amount * 100) !== expectedPaise && amount !== expectedPaise) {
        return NextResponse.json(
          { code: 'TAMPERED_AMOUNT', error: 'Client amount does not match authoritative package price.' },
          { status: 400 }
        );
      }

      const receiptId = `rcpt_${String(userId).slice(0, 6)}_${crypto.randomBytes(4).toString('hex')}`;
      const order = await razorpayInstance.orders.create({
        amount: expectedPaise,
        currency: 'INR',
        receipt: receiptId,
        notes: {
          userId: String(userId),
          planType: resolvedPkg.id,
          packageId: resolvedPkg.id,
          courseType: resolvedPkg.courseType,
          includedExams: resolvedPkg.includedExams.join(','),
          pricingVersion: resolvedPkg.pricingVersion,
          isUpgrade: isUpgrade ? 'true' : 'false',
          ...(upgradeQuote ? { upgradePolicyVersion: upgradeQuote.upgradePolicyVersion } : {}),
        },
      });

      if (isUpgrade && upgradeQuote) {
        try {
          await reserveUpgradeCredit({ db, orderId: order.id, userId: String(userId), quote: upgradeQuote });
        } catch (resErr: any) {
          const code = resErr?.message === 'CREDIT_ALREADY_RESERVED' ? 'CREDIT_ALREADY_RESERVED' : 'RESERVATION_FAILED';
          return NextResponse.json(
            { code, error: 'Upgrade credit is already reserved or consumed by another order.' },
            { status: 409 }
          );
        }
      }

      const cycles = await loadExamCyclesAdmin(db);
      const cycleSnapshots: Record<string, any> = {};
      for (const ex of resolvedPkg.includedExams) {
        cycleSnapshots[ex] = cycles[ex];
      }

      await db.collection('paymentOrders').doc(order.id).set({
        orderId: order.id,
        userId: String(userId),
        packageId: resolvedPkg.id,
        packageName: resolvedPkg.name,
        courseType: resolvedPkg.courseType,
        includedExams: resolvedPkg.includedExams,
        amountInPaise: expectedPaise,
        currency: 'INR',
        pricingVersion: resolvedPkg.pricingVersion,
        packageSnapshot: resolvedPkg,
        examCycleSnapshots: cycleSnapshots,
        isUpgrade: Boolean(isUpgrade && upgradeQuote),
        ...(upgradeQuote
          ? {
              upgradePolicyVersion: upgradeQuote.upgradePolicyVersion,
              completeCoursePricePaise: upgradeQuote.completeCoursePricePaise,
              eligibleCreditPaise: upgradeQuote.eligibleCreditPaise,
              allocations: upgradeQuote.allocations,
              originalPaymentReferences: Array.from(
                new Set(upgradeQuote.allocations.map((a) => a.originalPaymentId))
              ),
            }
          : {}),
        status: 'created',
        createdAt: new Date().toISOString(),
      });

      return NextResponse.json({
        ...order,
        packageId: resolvedPkg.id,
        packageName: resolvedPkg.name,
        pricingVersion: resolvedPkg.pricingVersion,
        isUpgrade: Boolean(isUpgrade && upgradeQuote),
        ...(upgradeQuote
          ? {
              eligibleCreditPaise: upgradeQuote.eligibleCreditPaise,
              completeCoursePricePaise: upgradeQuote.completeCoursePricePaise,
            }
          : {}),
      });
    }

    // Legacy plan fallback (preserves production ₹99 / ₹199 checkout)
    const legacyPlan = getPlanById(resolvedId);
    const isAllowedLegacy = Boolean(
      legacyPlan && legacyPlan.priceInr > 0 && (legacyPlan.isLive || (isStaging && legacyPlan.id === 'premium_30d'))
    );
    if (!legacyPlan || !isAllowedLegacy) {
      return NextResponse.json(
        { code: 'INVALID_PACKAGE', error: 'Selected subscription plan is not currently available for checkout.' },
        { status: 400 }
      );
    }

    const amountInPaise = Math.round(legacyPlan.priceInr * 100);
    const receiptId = `receipt_${String(userId).slice(0, 6)}_${crypto.randomBytes(4).toString('hex')}`;
    const order = await razorpayInstance.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: receiptId,
      notes: {
        userId: String(userId),
        planType: legacyPlan.id,
        planTier: legacyPlan.tier,
      },
    });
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
