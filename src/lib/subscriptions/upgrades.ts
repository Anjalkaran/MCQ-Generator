import type { Firestore } from 'firebase-admin/firestore';
import {
  PRICING_VERSION,
  UPGRADE_POLICY,
  UPGRADE_POLICY_VERSION,
  allocateCombinedTestBatchCreditPaise,
  getCoursePackageById,
  type CoursePackageConfig,
  type PurchasableExamCode,
} from '@/lib/subscriptions/course-catalog';
import { loadExamCyclesAdmin } from '@/lib/subscriptions/activation';

export interface UpgradeAllocation {
  exam: PurchasableExamCode;
  originalPaymentId: string;
  originalPackageId: string;
  originalAmountPaise: number;
  allocatedCreditPaise: number;
}

export interface UpgradeQuote {
  eligible: boolean;
  reasonCode?: string;
  reason?: string;
  targetPackage?: CoursePackageConfig;
  pricingVersion: string;
  upgradePolicyVersion: string;
  completeCoursePricePaise: number;
  eligibleCreditPaise: number;
  finalPayablePaise: number;
  allocations: UpgradeAllocation[];
  examCycleIds: Partial<Record<PurchasableExamCode, string>>;
}

const RESERVATION_TTL_MS = 30 * 60 * 1000; // 30 minutes

function isEnvUpgradeEnabled(): boolean {
  const isStaging = process.env.NEXT_PUBLIC_APP_ENV === 'staging' || process.env.APP_ENV === 'staging';
  return isStaging ? UPGRADE_POLICY.activeInStaging : UPGRADE_POLICY.activeInProduction;
}

/**
 * Server-authoritative Test Batch -> Complete Course upgrade quote calculator.
 * Enforces all eligibility safeguards (§4 & §5):
 * - Verified payment owned by authenticated student
 * - Active, non-expired Test Batch entitlement for every target exam
 * - Excludes refunded, disputed, complimentary, promotional, unverified, and legacy Pro payments
 * - Prevents duplicate/already-consumed/reserved credit reuse
 * - Deterministic proportional allocation for partial upgrades from combined Test Batches
 */
export async function computeUpgradeQuote(params: {
  db: Firestore;
  userId: string;
  targetPackageId: string;
}): Promise<UpgradeQuote> {
  const { db, userId, targetPackageId } = params;

  if (!isEnvUpgradeEnabled()) {
    return {
      eligible: false,
      reasonCode: 'UPGRADE_POLICY_INACTIVE',
      reason: 'Course upgrades are not enabled in this environment.',
      pricingVersion: PRICING_VERSION,
      upgradePolicyVersion: UPGRADE_POLICY_VERSION,
      completeCoursePricePaise: 0,
      eligibleCreditPaise: 0,
      finalPayablePaise: 0,
      allocations: [],
      examCycleIds: {},
    };
  }

  if (/\bip\b|group_?b/i.test(targetPackageId)) {
    return {
      eligible: false,
      reasonCode: 'IP_COURSE_COMING_SOON',
      reason: 'Inspector of Posts (IP) courses are Coming Soon and ineligible for upgrade.',
      pricingVersion: PRICING_VERSION,
      upgradePolicyVersion: UPGRADE_POLICY_VERSION,
      completeCoursePricePaise: 0,
      eligibleCreditPaise: 0,
      finalPayablePaise: 0,
      allocations: [],
      examCycleIds: {},
    };
  }

  const targetPkg = getCoursePackageById(targetPackageId);
  if (!targetPkg || targetPkg.courseType !== 'complete') {
    return {
      eligible: false,
      reasonCode: 'INVALID_UPGRADE_TARGET',
      reason: 'Target package must be an active Complete Course package.',
      pricingVersion: PRICING_VERSION,
      upgradePolicyVersion: UPGRADE_POLICY_VERSION,
      completeCoursePricePaise: 0,
      eligibleCreditPaise: 0,
      finalPayablePaise: 0,
      allocations: [],
      examCycleIds: {},
    };
  }

  const userSnap = await db.collection('users').doc(userId).get();
  if (!userSnap.exists) {
    return {
      eligible: false,
      reasonCode: 'USER_NOT_FOUND',
      reason: 'Student account not found.',
      targetPackage: targetPkg,
      pricingVersion: PRICING_VERSION,
      upgradePolicyVersion: UPGRADE_POLICY_VERSION,
      completeCoursePricePaise: targetPkg.priceInPaise,
      eligibleCreditPaise: 0,
      finalPayablePaise: targetPkg.priceInPaise,
      allocations: [],
      examCycleIds: {},
    };
  }

  const userData = userSnap.data() || {};
  const entMap = userData.examEntitlements || {};
  const now = new Date();
  const cycles = await loadExamCyclesAdmin(db);
  const examCycleIds: Partial<Record<PurchasableExamCode, string>> = {};

  // Verify every target exam has an active, non-expired Test Batch entitlement
  const payIdsNeeded = new Set<string>();
  for (const exam of targetPkg.includedExams) {
    examCycleIds[exam] = cycles[exam].cycleId;
    const ent = entMap[exam];
    if (!ent || ent.status !== 'active' || ent.courseType !== 'test_batch') {
      return {
        eligible: false,
        reasonCode: 'NO_ACTIVE_TEST_BATCH',
        reason: `Active ${exam} Test Batch is required to upgrade to ${targetPkg.name}.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    const exp = ent.validUntil ? new Date(ent.validUntil) : null;
    if (exp && !Number.isNaN(exp.getTime()) && exp <= now) {
      return {
        eligible: false,
        reasonCode: 'TEST_BATCH_EXPIRED',
        reason: `Your ${exam} Test Batch has expired and is no longer eligible for upgrade credit.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    if (!ent.paymentId || String(ent.paymentId).startsWith('admin_')) {
      return {
        eligible: false,
        reasonCode: 'COMPLIMENTARY_NO_CREDIT',
        reason: `Promotional or manual ${exam} Test Batch access does not generate monetary upgrade credit.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    payIdsNeeded.add(String(ent.paymentId));
  }

  // Fetch and validate all original payment documents
  const paymentDocs = new Map<string, Record<string, any>>();
  for (const pid of payIdsNeeded) {
    const pSnap = await db.collection('payments').doc(pid).get();
    if (!pSnap.exists) {
      return {
        eligible: false,
        reasonCode: 'ORIGINAL_PAYMENT_NOT_FOUND',
        reason: `Original verified payment (${pid}) was not found.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    const pData = pSnap.data() || {};
    if (String(pData.userId || '') !== userId) {
      return {
        eligible: false,
        reasonCode: 'CROSS_ACCOUNT_PAYMENT_DENIED',
        reason: 'Original payment does not belong to the authenticated student.',
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    if (pData.status !== 'verified') {
      return {
        eligible: false,
        reasonCode: 'UNVERIFIED_PAYMENT',
        reason: 'Original payment is not verified.',
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    if (pData.disputeStatus === 'open' || pData.chargebackStatus === 'open') {
      return {
        eligible: false,
        reasonCode: 'DISPUTE_BLOCKED',
        reason: 'Upgrade credit is blocked due to an open payment dispute or chargeback.',
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    if (pData.isComplimentary === true || pData.isPromotional === true) {
      return {
        eligible: false,
        reasonCode: 'COMPLIMENTARY_NO_CREDIT',
        reason: 'Promotional/complimentary access cannot generate monetary credit.',
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }
    paymentDocs.set(pid, pData);
  }

  // Compute allocations per exam from each verified payment
  const allocations: UpgradeAllocation[] = [];
  const totalRequestedPerPayment = new Map<string, number>();

  for (const exam of targetPkg.includedExams) {
    const ent = entMap[exam];
    const pid = String(ent.paymentId);
    const pData = paymentDocs.get(pid)!;

    const grossPaise = Number(pData.amountInPaise ?? Math.round(Number(pData.amountInr || 0) * 100));
    const refundedPaise =
      pData.refundStatus === 'refunded'
        ? Number(pData.refundAmountInPaise || grossPaise)
        : Number(pData.refundAmountInPaise || 0);
    const netEligiblePaise = Math.max(0, grossPaise - refundedPaise);

    const pExams: PurchasableExamCode[] = Array.isArray(pData.includedExams)
      ? pData.includedExams
      : [exam];
    const perExamShare = allocateCombinedTestBatchCreditPaise(pExams, netEligiblePaise);
    const examSharePaise = perExamShare[exam] || 0;

    const consumedMap = (pData.consumedCreditByExam || {}) as Record<string, number>;
    if (Number(consumedMap[exam] || 0) > 0) {
      return {
        eligible: false,
        reasonCode: 'CREDIT_ALREADY_CONSUMED',
        reason: `Upgrade credit for ${exam} from payment ${pid} has already been consumed.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }

    const totalConsumed = Number(pData.consumedCreditPaise || 0);
    const totalReserved = Number(pData.reservedCreditPaise || 0);
    const alreadyAllocatedFromSamePid = totalRequestedPerPayment.get(pid) || 0;
    const remainingOnPayment = Math.max(
      0,
      netEligiblePaise - totalConsumed - totalReserved - alreadyAllocatedFromSamePid
    );

    const allocPaise = Math.min(examSharePaise, remainingOnPayment);
    if (allocPaise <= 0) {
      return {
        eligible: false,
        reasonCode: 'NO_REMAINING_CREDIT',
        reason: `No remaining eligible credit on payment ${pid} for ${exam}.`,
        targetPackage: targetPkg,
        pricingVersion: PRICING_VERSION,
        upgradePolicyVersion: UPGRADE_POLICY_VERSION,
        completeCoursePricePaise: targetPkg.priceInPaise,
        eligibleCreditPaise: 0,
        finalPayablePaise: targetPkg.priceInPaise,
        allocations: [],
        examCycleIds,
      };
    }

    totalRequestedPerPayment.set(pid, alreadyAllocatedFromSamePid + allocPaise);
    allocations.push({
      exam,
      originalPaymentId: pid,
      originalPackageId: String(pData.planId || ent.packageId || ''),
      originalAmountPaise: grossPaise,
      allocatedCreditPaise: allocPaise,
    });
  }

  const rawCreditSum = allocations.reduce((s, a) => s + a.allocatedCreditPaise, 0);
  const eligibleCreditPaise = Math.min(rawCreditSum, targetPkg.priceInPaise);
  const finalPayablePaise = Math.max(0, targetPkg.priceInPaise - eligibleCreditPaise);

  return {
    eligible: true,
    targetPackage: targetPkg,
    pricingVersion: PRICING_VERSION,
    upgradePolicyVersion: UPGRADE_POLICY_VERSION,
    completeCoursePricePaise: targetPkg.priceInPaise,
    eligibleCreditPaise,
    finalPayablePaise,
    allocations,
    examCycleIds,
  };
}

/**
 * Atomically reserve upgrade credit on contributing original payments before creating Razorpay order.
 * Prevents concurrent upgrade requests from double-spending the same credit.
 */
export async function reserveUpgradeCredit(params: {
  db: Firestore;
  orderId: string;
  userId: string;
  quote: UpgradeQuote;
}) {
  const { db, orderId, userId, quote } = params;
  if (!quote.eligible || !quote.targetPackage) {
    throw new Error(quote.reasonCode || 'UPGRADE_NOT_ELIGIBLE');
  }

  const byPayment = new Map<string, number>();
  for (const a of quote.allocations) {
    byPayment.set(a.originalPaymentId, (byPayment.get(a.originalPaymentId) || 0) + a.allocatedCreditPaise);
  }

  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + RESERVATION_TTL_MS).toISOString();

  await db.runTransaction(async (tx) => {
    const paySnaps = new Map<string, { ref: FirebaseFirestore.DocumentReference; data: Record<string, any> }>();
    for (const pid of byPayment.keys()) {
      const ref = db.collection('payments').doc(pid);
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error('ORIGINAL_PAYMENT_NOT_FOUND');
      paySnaps.set(pid, { ref, data: snap.data() || {} });
    }

    for (const [pid, reqAmt] of byPayment.entries()) {
      const { data } = paySnaps.get(pid)!;
      const gross = Number(data.amountInPaise ?? Math.round(Number(data.amountInr || 0) * 100));
      const refunded =
        data.refundStatus === 'refunded'
          ? Number(data.refundAmountInPaise || gross)
          : Number(data.refundAmountInPaise || 0);
      const net = Math.max(0, gross - refunded);
      const consumed = Number(data.consumedCreditPaise || 0);
      const reserved = Number(data.reservedCreditPaise || 0);

      if (consumed + reserved + reqAmt > net) {
        throw new Error('CREDIT_ALREADY_RESERVED');
      }
    }

    for (const [pid, reqAmt] of byPayment.entries()) {
      const { ref, data } = paySnaps.get(pid)!;
      tx.update(ref, {
        reservedCreditPaise: Number(data.reservedCreditPaise || 0) + reqAmt,
      });
    }

    tx.set(db.collection('creditReservations').doc(orderId), {
      orderId,
      userId,
      targetPackageId: quote.targetPackage!.id,
      pricingVersion: quote.pricingVersion,
      upgradePolicyVersion: quote.upgradePolicyVersion,
      totalCreditPaise: quote.eligibleCreditPaise,
      finalPayablePaise: quote.finalPayablePaise,
      allocations: quote.allocations,
      status: 'reserved',
      createdAt: nowIso,
      expiresAt,
    });
  });
}

/**
 * Atomically consume reserved credit upon verified upgrade payment.
 */
export async function consumeUpgradeCredit(params: {
  db: Firestore;
  orderId: string;
  upgradePaymentId: string;
}) {
  const { db, orderId, upgradePaymentId } = params;
  if (!orderId) return { consumed: false };

  const resRef = db.collection('creditReservations').doc(orderId);
  return db.runTransaction(async (tx) => {
    const resSnap = await tx.get(resRef);
    if (!resSnap.exists) return { consumed: false };
    const resData = resSnap.data() || {};
    if (resData.status === 'consumed') return { consumed: true, idempotent: true };

    const allocations: UpgradeAllocation[] = Array.isArray(resData.allocations) ? resData.allocations : [];
    const byPayment = new Map<string, UpgradeAllocation[]>();
    for (const a of allocations) {
      if (!byPayment.has(a.originalPaymentId)) byPayment.set(a.originalPaymentId, []);
      byPayment.get(a.originalPaymentId)!.push(a);
    }

    const paySnaps = new Map<string, { ref: FirebaseFirestore.DocumentReference; data: Record<string, any> }>();
    for (const pid of byPayment.keys()) {
      const ref = db.collection('payments').doc(pid);
      const snap = await tx.get(ref);
      if (snap.exists) paySnaps.set(pid, { ref, data: snap.data() || {} });
    }

    for (const [pid, allocs] of byPayment.entries()) {
      const entry = paySnaps.get(pid);
      if (!entry) continue;
      const sumAmt = allocs.reduce((s, x) => s + x.allocatedCreditPaise, 0);
      const prevConsumedByExam = { ...(entry.data.consumedCreditByExam || {}) };
      for (const a of allocs) {
        prevConsumedByExam[a.exam] = Number(prevConsumedByExam[a.exam] || 0) + a.allocatedCreditPaise;
      }
      const nextReserved =
        resData.status === 'reserved'
          ? Math.max(0, Number(entry.data.reservedCreditPaise || 0) - sumAmt)
          : Number(entry.data.reservedCreditPaise || 0);

      tx.update(entry.ref, {
        reservedCreditPaise: nextReserved,
        consumedCreditPaise: Number(entry.data.consumedCreditPaise || 0) + sumAmt,
        consumedCreditByExam: prevConsumedByExam,
        consumedByUpgradePayments: [...(entry.data.consumedByUpgradePayments || []), upgradePaymentId],
      });
    }

    tx.update(resRef, {
      status: 'consumed',
      upgradePaymentId,
      consumedAt: new Date().toISOString(),
    });
    return { consumed: true, idempotent: false, allocations };
  });
}

/**
 * Safely release an unused credit reservation (failed/cancelled/expired upgrade order).
 */
export async function releaseUpgradeReservation(params: {
  db: Firestore;
  orderId: string;
  reason: string;
}) {
  const { db, orderId, reason } = params;
  const resRef = db.collection('creditReservations').doc(orderId);
  return db.runTransaction(async (tx) => {
    const resSnap = await tx.get(resRef);
    if (!resSnap.exists) return { released: false };
    const resData = resSnap.data() || {};
    if (resData.status !== 'reserved') return { released: false, status: resData.status };

    const allocations: UpgradeAllocation[] = Array.isArray(resData.allocations) ? resData.allocations : [];
    const byPayment = new Map<string, number>();
    for (const a of allocations) {
      byPayment.set(a.originalPaymentId, (byPayment.get(a.originalPaymentId) || 0) + a.allocatedCreditPaise);
    }

    const paySnaps = new Map<string, { ref: FirebaseFirestore.DocumentReference; data: Record<string, any> }>();
    for (const pid of byPayment.keys()) {
      const ref = db.collection('payments').doc(pid);
      const snap = await tx.get(ref);
      if (snap.exists) paySnaps.set(pid, { ref, data: snap.data() || {} });
    }

    for (const [pid, amt] of byPayment.entries()) {
      const entry = paySnaps.get(pid);
      if (!entry) continue;
      tx.update(entry.ref, {
        reservedCreditPaise: Math.max(0, Number(entry.data.reservedCreditPaise || 0) - amt),
      });
    }

    tx.update(resRef, {
      status: 'released',
      releaseReason: reason,
      releasedAt: new Date().toISOString(),
    });
    return { released: true };
  });
}
