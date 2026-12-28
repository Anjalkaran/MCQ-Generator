/**
 * Unified Examination-Specific & Legacy-Compatible Entitlement Resolver.
 *
 * - Preserves 100% of existing production paid subscribers (`isPro`, `proValidUntil`, `subscribedCategory`)
 *   without forcing re-purchase or downgrading benefits.
 * - Enforces strict per-examination and per-course-type boundaries for new Course Packages:
 *     - Complete Course: full videos, premium PDFs, MCQs, mock tests until exam cycle.
 *     - Test Batch: full MCQs, topic/syllabus/mock/daily/weekly/PYQ tests for 90 days (NO premium videos/PDFs).
 *     - IP category remains free-for-all existing preparation content; purchases are blocked ("Coming Soon").
 */

import { ADMIN_EMAILS } from '@/lib/constants';
import {
  DEFAULT_EXAM_CYCLES,
  formatIstDate,
  getCycleValidityDisplay,
  type CourseType,
  type ExamCycleConfig,
  type PurchasableExamCode,
} from '@/lib/subscriptions/course-catalog';

export interface ExamEntitlementRecord {
  examCategory: PurchasableExamCode;
  courseType: CourseType | 'legacy_pro' | 'legacy_premium';
  packageId: string;
  packageName?: string;
  status: 'active' | 'expired' | 'refunded' | 'revoked';
  purchasedAt: string;
  validUntil: string | null; // null = valid until announced exam cycle
  examCycleId?: string | null;
  paymentId?: string;
  orderId?: string;
  amountInPaise?: number;
  pricingVersion?: string;
}

export type ExamEntitlementsMap = Partial<Record<PurchasableExamCode, ExamEntitlementRecord>>;

export interface ResolvedExamAccess {
  examCategory: PurchasableExamCode;
  hasAccess: boolean;
  isLegacy: boolean;
  courseType: CourseType | 'legacy_pro' | 'legacy_premium' | 'free';
  status: 'active' | 'expired' | 'refunded' | 'revoked' | 'none';
  hasMcqAndTestAccess: boolean;
  hasVideoAccess: boolean;
  hasPremiumPdfAccess: boolean;
  validUntil: Date | null;
  validityLabel: string;
  purchasedAt: Date | null;
  examCycleId: string | null;
  packageId: string | null;
  packageName: string;
}

function parseDateSafe(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    return new Date(val.seconds * 1000);
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function normalizeExamCode(cat?: string): PurchasableExamCode | null {
  const c = String(cat || '').trim().toUpperCase();
  if (c === 'MTS') return 'MTS';
  if (c === 'POSTMAN' || c === 'MAIL GUARD' || c === 'MG') return 'POSTMAN';
  if (c === 'PA' || c === 'SA' || c === 'PA/SA') return 'PA';
  return null;
}

/**
 * Resolve a student's entitlement for a specific examination (`MTS` | `POSTMAN` | `PA`).
 */
export function resolveExamEntitlement(
  userData: Record<string, any> | null | undefined,
  examCategory: string,
  examCycles: Partial<Record<PurchasableExamCode, ExamCycleConfig>> = DEFAULT_EXAM_CYCLES
): ResolvedExamAccess {
  const exam = normalizeExamCode(examCategory) || 'MTS';
  const noneResult: ResolvedExamAccess = {
    examCategory: exam,
    hasAccess: false,
    isLegacy: false,
    courseType: 'free',
    status: 'none',
    hasMcqAndTestAccess: false,
    hasVideoAccess: false,
    hasPremiumPdfAccess: false,
    validUntil: null,
    validityLabel: 'Not purchased',
    purchasedAt: null,
    examCycleId: null,
    packageId: null,
    packageName: 'Free Starter',
  };

  if (!userData || userData.disabled === true || userData.accountStatus === 'revoked') {
    return noneResult;
  }

  const email = String(userData.email || '').toLowerCase();
  if (email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(email)) {
    return {
      examCategory: exam,
      hasAccess: true,
      isLegacy: false,
      courseType: 'complete',
      status: 'active',
      hasMcqAndTestAccess: true,
      hasVideoAccess: true,
      hasPremiumPdfAccess: true,
      validUntil: null,
      validityLabel: 'Admin Access',
      purchasedAt: null,
      examCycleId: examCycles[exam]?.cycleId || null,
      packageId: 'admin',
      packageName: 'Administrator Access',
    };
  }

  const now = new Date();

  // 1. Check new examination-specific entitlement map first
  const entMap = (userData.examEntitlements || {}) as ExamEntitlementsMap;
  const rec = entMap[exam];
  if (rec) {
    if (rec.status === 'refunded' || rec.status === 'revoked') {
      return {
        ...noneResult,
        courseType: rec.courseType,
        status: rec.status,
        packageId: rec.packageId,
        packageName: rec.packageName || rec.packageId,
        validityLabel: rec.status === 'refunded' ? 'Refunded' : 'Revoked',
      };
    }

    const cycle = examCycles[exam] || DEFAULT_EXAM_CYCLES[exam];
    const effectiveExpiry =
      rec.courseType === 'complete'
        ? parseDateSafe(cycle?.courseAccessExpiry || cycle?.revisedExamDate || cycle?.examDate || rec.validUntil)
        : parseDateSafe(rec.validUntil);
    const isExpired = rec.status === 'expired' || Boolean(effectiveExpiry && effectiveExpiry <= now);

    if (isExpired) {
      return {
        examCategory: exam,
        hasAccess: false,
        isLegacy: false,
        courseType: rec.courseType,
        status: 'expired',
        hasMcqAndTestAccess: false,
        hasVideoAccess: false,
        hasPremiumPdfAccess: false,
        validUntil: effectiveExpiry,
        validityLabel: effectiveExpiry ? `Expired on ${formatIstDate(effectiveExpiry)}` : 'Expired',
        purchasedAt: parseDateSafe(rec.purchasedAt),
        examCycleId: rec.examCycleId || cycle?.cycleId || null,
        packageId: rec.packageId,
        packageName: rec.packageName || rec.packageId,
      };
    }

    const isComplete = rec.courseType === 'complete' || rec.courseType === 'legacy_premium';
    const validityLabel =
      rec.courseType === 'complete'
        ? getCycleValidityDisplay(cycle)
        : effectiveExpiry
        ? `Valid until ${formatIstDate(effectiveExpiry)}`
        : '90 days from activation';

    return {
      examCategory: exam,
      hasAccess: true,
      isLegacy: rec.courseType === 'legacy_pro' || rec.courseType === 'legacy_premium',
      courseType: rec.courseType,
      status: 'active',
      hasMcqAndTestAccess: true,
      hasVideoAccess: isComplete,
      hasPremiumPdfAccess: isComplete || rec.courseType === 'legacy_pro',
      validUntil: effectiveExpiry,
      validityLabel,
      purchasedAt: parseDateSafe(rec.purchasedAt),
      examCycleId: rec.examCycleId || cycle?.cycleId || null,
      packageId: rec.packageId,
      packageName: rec.packageName || (isComplete ? `${exam} Complete Course` : `${exam} Test Batch`),
    };
  }

  // 2. Backward-compatible Legacy Production Subscriber fallback (NO `examEntitlements` entry for this exam)
  //    Preserves existing paid Pro subscribers (₹99 MTS/Postman, ₹199 PA) & draft Premium staging users.
  const activePlanId = String(userData.activePlanId || '').toLowerCase();
  const isNewCatalogUser = activePlanId.startsWith('complete_') || activePlanId.startsWith('test_');
  if (isNewCatalogUser) {
    // New-catalog users ONLY get access to exams explicitly present in `examEntitlements`!
    return noneResult;
  }

  if (userData.isPro === true) {
    const legacyExpiry = parseDateSafe(userData.proValidUntil);
    const isExpired = Boolean(legacyExpiry && legacyExpiry <= now);
    const legacySubCat = String(userData.subscribedCategory || userData.examCategory || 'MTS').toUpperCase();
    const coversExam =
      legacySubCat === 'PA'
        ? ['PA', 'POSTMAN', 'MTS'].includes(exam)
        : legacySubCat === 'MTS' || legacySubCat === 'POSTMAN'
        ? ['MTS', 'POSTMAN'].includes(exam)
        : legacySubCat === exam;

    if (!coversExam) return noneResult;

    const legacyTier = String(userData.planTier || 'pro').toLowerCase() === 'premium' ? 'legacy_premium' : 'legacy_pro';
    if (isExpired) {
      return {
        examCategory: exam,
        hasAccess: false,
        isLegacy: true,
        courseType: legacyTier,
        status: 'expired',
        hasMcqAndTestAccess: false,
        hasVideoAccess: false,
        hasPremiumPdfAccess: false,
        validUntil: legacyExpiry,
        validityLabel: legacyExpiry ? `Expired on ${formatIstDate(legacyExpiry)}` : 'Expired',
        purchasedAt: null,
        examCycleId: null,
        packageId: userData.activePlanId || 'legacy_pro',
        packageName: legacyTier === 'legacy_premium' ? 'Legacy Premium Plan' : 'Legacy Pro Plan',
      };
    }

    return {
      examCategory: exam,
      hasAccess: true,
      isLegacy: true,
      courseType: legacyTier,
      status: 'active',
      hasMcqAndTestAccess: true,
      hasVideoAccess: legacyTier === 'legacy_premium',
      hasPremiumPdfAccess: true, // Preserves existing Pro PDF benefit
      validUntil: legacyExpiry,
      validityLabel: legacyExpiry ? `Valid until ${formatIstDate(legacyExpiry)}` : 'Active Legacy Pro',
      purchasedAt: null,
      examCycleId: null,
      packageId: userData.activePlanId || 'legacy_pro',
      packageName: legacyTier === 'legacy_premium' ? 'Legacy Premium Plan' : 'Legacy Pro Plan',
    };
  }

  return noneResult;
}

/**
 * Convenience server/client checks across a user's active exam or any of the 3 purchasable exams.
 */
export function hasAnyActiveMcqAccess(userData: Record<string, any> | null | undefined, targetExam?: string): boolean {
  if (targetExam) {
    const upper = targetExam.toUpperCase();
    if (upper === 'IP' || upper === 'GROUP B') return true;
    return resolveExamEntitlement(userData, upper).hasMcqAndTestAccess;
  }
  return (['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).some(
    (ex) => resolveExamEntitlement(userData, ex).hasMcqAndTestAccess
  );
}

export function hasExamVideoAccess(userData: Record<string, any> | null | undefined, targetExam?: string): boolean {
  if (targetExam) {
    return resolveExamEntitlement(userData, targetExam).hasVideoAccess;
  }
  return (['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).some(
    (ex) => resolveExamEntitlement(userData, ex).hasVideoAccess
  );
}

export function hasExamPremiumPdfAccess(userData: Record<string, any> | null | undefined, targetExam?: string): boolean {
  if (targetExam) {
    return resolveExamEntitlement(userData, targetExam).hasPremiumPdfAccess;
  }
  return (['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).some(
    (ex) => resolveExamEntitlement(userData, ex).hasPremiumPdfAccess
  );
}
