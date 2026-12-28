import type { Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_EXAM_CYCLES,
  TEST_BATCH_VALIDITY_DAYS,
  getCoursePackageById,
  type CoursePackageConfig,
  type ExamCycleConfig,
  type PurchasableExamCode,
} from '@/lib/subscriptions/course-catalog';
import { calculatePlanExpiry, getPlanById } from '@/lib/subscriptions/plans';
import { consumeUpgradeCredit } from '@/lib/subscriptions/upgrades';
import type { ExamEntitlementRecord, ExamEntitlementsMap } from '@/lib/subscriptions/entitlements';

export async function loadExamCyclesAdmin(db: Firestore): Promise<Record<PurchasableExamCode, ExamCycleConfig>> {
  const result: Record<PurchasableExamCode, ExamCycleConfig> = {
    MTS: { ...DEFAULT_EXAM_CYCLES.MTS },
    POSTMAN: { ...DEFAULT_EXAM_CYCLES.POSTMAN },
    PA: { ...DEFAULT_EXAM_CYCLES.PA },
  };
  try {
    const snap = await db.collection('examCycles').get();
    for (const d of snap.docs) {
      const code = d.id.toUpperCase() as PurchasableExamCode;
      if (code === 'MTS' || code === 'POSTMAN' || code === 'PA') {
        result[code] = { ...result[code], ...(d.data() as Partial<ExamCycleConfig>) };
      }
    }
  } catch {
    // Fallback to defaults
  }
  return result;
}

export async function activatePackageEntitlements(params: {
  db: Firestore;
  userId: string;
  packageId: string;
  paymentId: string;
  orderId: string;
  amountInPaise: number;
  source: 'razorpay_verify' | 'razorpay_webhook';
  phoneNumber?: string;
  snapshot?: Record<string, any> | null;
}): Promise<{
  planName: string;
  proValidUntil: string | null;
  includedExams: PurchasableExamCode[];
  courseType: string;
}> {
  const { db, userId, packageId, paymentId, orderId, amountInPaise, source, phoneNumber, snapshot } = params;
  const now = new Date();
  const nowIso = now.toISOString();

  const userRef = db.collection('users').doc(userId);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new Error(`USER_NOT_FOUND:${userId}`);
  }
  const userData = userSnap.data() || {};
  const userName = userData.name || 'Student';

  const catalogPkg: CoursePackageConfig | undefined =
    (snapshot?.packageSnapshot as CoursePackageConfig | undefined) || getCoursePackageById(packageId);

  if (catalogPkg) {
    const cycles = await loadExamCyclesAdmin(db);
    const existingMap: ExamEntitlementsMap = { ...(userData.examEntitlements || {}) };

    let latestExpiry: Date | null = null;
    for (const exam of catalogPkg.includedExams) {
      const cycle = cycles[exam];
      let validUntilIso: string | null = null;
      if (catalogPkg.courseType === 'complete') {
        const exp = cycle?.courseAccessExpiry || cycle?.revisedExamDate || cycle?.examDate || null;
        validUntilIso = exp ? new Date(exp).toISOString() : null;
      } else {
        const expDate = new Date(now.getTime() + TEST_BATCH_VALIDITY_DAYS * 86_400_000);
        validUntilIso = expDate.toISOString();
      }
      if (validUntilIso) {
        const d = new Date(validUntilIso);
        if (!latestExpiry || d > latestExpiry) latestExpiry = d;
      }

      const rec: ExamEntitlementRecord = {
        examCategory: exam,
        courseType: catalogPkg.courseType,
        packageId: catalogPkg.id,
        packageName: catalogPkg.name,
        status: 'active',
        purchasedAt: nowIso,
        validUntil: validUntilIso,
        examCycleId: catalogPkg.courseType === 'complete' ? cycle?.cycleId || null : null,
        paymentId,
        orderId,
        amountInPaise,
        pricingVersion: catalogPkg.pricingVersion,
      };
      existingMap[exam] = rec;
    }

    const hasAnyComplete = Object.values(existingMap).some(
      (e) => e && e.status === 'active' && e.courseType === 'complete'
    );

    const existingProValid = userData.proValidUntil?.toDate
      ? userData.proValidUntil.toDate()
      : userData.proValidUntil
      ? new Date(userData.proValidUntil)
      : null;

    // Never shorten an existing valid legacy/prior expiry!
    let finalProValidUntil: Date | null = latestExpiry;
    if (existingProValid && !Number.isNaN(existingProValid.getTime()) && (!finalProValidUntil || existingProValid > finalProValidUntil)) {
      finalProValidUntil = existingProValid;
    }

    const currentCat = String(userData.examCategory || '').toUpperCase();
    const subscribedCategory = catalogPkg.includedExams.includes(currentCat as PurchasableExamCode)
      ? currentCat
      : catalogPkg.includedExams[0];

    const updateData: Record<string, any> = {
      isPro: true,
      planTier: hasAnyComplete ? 'premium' : 'pro',
      activePlanId: catalogPkg.id,
      subscribedCategory,
      examEntitlements: existingMap,
      lastPaymentId: paymentId,
      ...(finalProValidUntil ? { proValidUntil: finalProValidUntil } : {}),
    };
    if (phoneNumber && !userData.phone) updateData.phone = phoneNumber;

    await userRef.update(updateData);

    const isUpgrade = Boolean(snapshot?.isUpgrade);
    if (isUpgrade && orderId) {
      await consumeUpgradeCredit({ db, orderId, upgradePaymentId: paymentId });
    }

    await db
      .collection('payments')
      .doc(paymentId)
      .set(
        {
          paymentId,
          orderId,
          userId,
          userName,
          planId: catalogPkg.id,
          planName: isUpgrade ? `${catalogPkg.name} (Upgrade)` : catalogPkg.name,
          courseType: catalogPkg.courseType,
          includedExams: catalogPkg.includedExams,
          pricingVersion: catalogPkg.pricingVersion,
          amountInPaise,
          amountInr: amountInPaise / 100,
          currency: 'INR',
          status: 'verified',
          refundStatus: 'none',
          isUpgrade,
          ...(isUpgrade
            ? {
                upgradePolicyVersion: snapshot?.upgradePolicyVersion || null,
                originalPackagePricePaise: snapshot?.completeCoursePricePaise || catalogPkg.priceInPaise,
                appliedUpgradeCreditPaise: snapshot?.eligibleCreditPaise || 0,
                upgradedFromPaymentIds: snapshot?.originalPaymentReferences || [],
              }
            : {}),
          source,
          proValidUntil: finalProValidUntil ? finalProValidUntil.toISOString() : null,
          verifiedAt: now,
        },
        { merge: true }
      );

    if (orderId) {
      await db
        .collection('paymentOrders')
        .doc(orderId)
        .set({ status: 'paid', paymentId, verifiedAt: nowIso }, { merge: true });
    }

    await db.collection('notifications').add({
      userId,
      userName,
      message: `${userName} purchased ${catalogPkg.name} (₹${amountInPaise / 100}).`,
      createdAt: now,
      isRead: false,
    });

    return {
      planName: catalogPkg.name,
      proValidUntil: finalProValidUntil ? finalProValidUntil.toISOString() : null,
      includedExams: catalogPkg.includedExams,
      courseType: catalogPkg.courseType,
    };
  }

  // Legacy plan fallback (e.g. mts_monthly, postman_monthly, pa_monthly)
  const legacyPlan = getPlanById(packageId);
  const proValidUntil = legacyPlan ? calculatePlanExpiry(legacyPlan) : (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d; })();
  let subscribedCategory = userData.examCategory || 'MTS';
  if (packageId === 'pa_monthly') subscribedCategory = 'PA';
  else if (packageId === 'postman_monthly') subscribedCategory = 'POSTMAN';
  else if (packageId === 'mts_monthly') subscribedCategory = 'MTS';

  const updateData: Record<string, any> = {
    isPro: true,
    proValidUntil,
    subscribedCategory,
    planTier: legacyPlan?.tier || 'pro',
    activePlanId: legacyPlan?.id || packageId,
    lastPaymentId: paymentId,
  };
  if (phoneNumber && !userData.phone) updateData.phone = phoneNumber;

  await userRef.update(updateData);
  await db
    .collection('payments')
    .doc(paymentId)
    .set(
      {
        paymentId,
        orderId,
        userId,
        userName,
        planId: legacyPlan?.id || packageId,
        planName: legacyPlan?.name || packageId,
        amountInPaise,
        amountInr: amountInPaise / 100,
        currency: 'INR',
        status: 'verified',
        refundStatus: 'none',
        source,
        proValidUntil: proValidUntil.toISOString(),
        verifiedAt: now,
      },
      { merge: true }
    );

  return {
    planName: legacyPlan?.name || packageId,
    proValidUntil: proValidUntil.toISOString(),
    includedExams: [subscribedCategory as PurchasableExamCode],
    courseType: 'legacy_pro',
  };
}

/**
 * Reconcile a refund event without revoking unrelated purchased courses.
 */
export async function reconcileRefundEntitlements(params: {
  db: Firestore;
  paymentId: string;
  refundId: string;
  amountInPaise: number;
}) {
  const { db, paymentId, refundId, amountInPaise } = params;
  const nowIso = new Date().toISOString();
  const payRef = db.collection('payments').doc(paymentId);
  const paySnap = await payRef.get();
  if (!paySnap.exists) return { found: false };

  const payData = paySnap.data() || {};
  if (payData.refundStatus === 'refunded' && payData.refundId === refundId) {
    return { found: true, idempotent: true, userUpdated: false, revokedCount: 0 };
  }
  const hasConsumedCredit = Number(payData.consumedCreditPaise || 0) > 0;
  await payRef.set(
    {
      refundStatus: 'refunded',
      refundId,
      refundAmountInPaise: amountInPaise,
      refundedAt: nowIso,
      ...(hasConsumedCredit || payData.isUpgrade ? { reconciliationRequired: true } : {}),
    },
    { merge: true }
  );

  const userId = payData.userId;
  if (!userId) return { found: true, userUpdated: false };

  const userRef = db.collection('users').doc(userId);
  const userSnap = await userRef.get();
  if (!userSnap.exists) return { found: true, userUpdated: false };

  const userData = userSnap.data() || {};
  const entMap: ExamEntitlementsMap = { ...(userData.examEntitlements || {}) };
  let revokedCount = 0;
  for (const [examKey, rec] of Object.entries(entMap)) {
    if (rec && rec.paymentId === paymentId) {
      entMap[examKey as PurchasableExamCode] = { ...rec, status: 'refunded' };
      revokedCount++;
    }
  }

  const stillActive = Object.values(entMap).some((r) => r && r.status === 'active');
  const hasComplete = Object.values(entMap).some((r) => r && r.status === 'active' && r.courseType === 'complete');

  await userRef.update({
    examEntitlements: entMap,
    isPro: stillActive,
    planTier: hasComplete ? 'premium' : stillActive ? 'pro' : 'free',
  });

  return { found: true, userUpdated: true, revokedCount };
}
