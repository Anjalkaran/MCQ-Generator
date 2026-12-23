/**
 * Authoritative Course Pricing Master & Examination-Cycle Configuration.
 *
 * - Single source of truth for all 14 approved Anjalkaran Academy 2.0 packages
 *   (7 Complete Course packages + 7 Test Batch packages), integer paise pricing,
 *   combination savings, and IP "Coming Soon" restriction.
 * - Preserves 100% compatibility with legacy Pro plans (`mts_monthly`, `postman_monthly`, `pa_monthly`).
 */

export type PurchasableExamCode = 'MTS' | 'POSTMAN' | 'PA';
export type AllExamCode = PurchasableExamCode | 'IP' | 'GROUP B';
export type CourseType = 'complete' | 'test_batch';
export type ValidityType = 'exam_cycle' | 'fixed_days' | 'calendar_month';

export interface CoursePackageConfig {
  id: string;
  name: string;
  courseType: CourseType;
  includedExams: PurchasableExamCode[];
  priceInPaise: number;
  priceInr: number;
  standaloneTotalInr: number;
  combinationSavingsInr: number;
  currency: 'INR';
  validityType: ValidityType;
  validityDays: number | null; // 90 for test_batch, null for exam_cycle
  examCycleLabel: string;
  features: {
    videoAccess: 'all_premium' | 'free_only';
    premiumPdfAccess: boolean;
    mcqAccess: boolean;
    dailyTests: boolean;
    weeklyTests: boolean;
    mockTests: boolean;
    pyqAccess: boolean;
    reasoningAccess: boolean;
    bookmarksAndMistakes: boolean;
    analytics: boolean;
    trilingualSupport: boolean;
  };
  isActive: boolean;
  isPublished: boolean;
  effectiveDate: string;
  pricingVersion: string;
}

export interface ExamCycleConfig {
  examCategory: PurchasableExamCode;
  cycleId: string;
  examYear: number;
  notificationRef: string;
  examDate: string | null; // ISO date when officially announced; null = TBA
  revisedExamDate: string | null;
  courseAccessExpiry: string | null; // ISO timestamp; null = valid until announced exam
  status: 'UPCOMING_TBA' | 'SCHEDULED' | 'POSTPONED' | 'COMPLETED';
  updatedAt: string;
}

export const PRICING_VERSION = '2026.12.v1';
export const EFFECTIVE_DATE = '2026-12-23T00:00:00+05:30';
export const TEST_BATCH_VALIDITY_DAYS = 90;

export const STANDALONE_PRICES_INR: Record<CourseType, Record<PurchasableExamCode, number>> = {
  complete: { MTS: 1999, POSTMAN: 2499, PA: 3499 },
  test_batch: { MTS: 199, POSTMAN: 249, PA: 399 },
};

export const UPGRADE_POLICY_VERSION = '2026.12.upgrade.v1';

/**
 * Approved Test Batch -> Complete Course Upgrade Policy.
 * - Activated in Cloud Staging (`NEXT_PUBLIC_APP_ENV === 'staging'`); production activation
 *   remains gated on final production deployment approval.
 * - Actual upgrade payable is always computed server-side from verified payment records.
 */
export const UPGRADE_POLICY = {
  version: UPGRADE_POLICY_VERSION,
  activeInStaging: true,
  activeInProduction: false,
  standardUpgradeExamplesPaise: {
    complete_mts: 180000, // ₹1,999 - ₹199 = ₹1,800
    complete_postman: 225000, // ₹2,499 - ₹249 = ₹2,250
    complete_pa: 310000, // ₹3,499 - ₹399 = ₹3,100
    complete_postman_mts: 265100, // ₹2,999 - ₹348 = ₹2,651
    complete_pa_mts: 350100, // ₹3,999 - ₹498 = ₹3,501
    complete_pa_postman: 395100, // ₹4,499 - ₹548 = ₹3,951
    complete_pa_postman_mts: 435200, // ₹4,999 - ₹647 = ₹4,352
  },
} as const;

/**
 * Deterministic proportional credit allocation for combined Test Batch payments (integer paise).
 * Ensures sum of allocated shares across `includedExams` equals `netPaidPaise` exactly.
 */
export function allocateCombinedTestBatchCreditPaise(
  includedExams: PurchasableExamCode[],
  netPaidPaise: number
): Record<PurchasableExamCode, number> {
  const result: Partial<Record<PurchasableExamCode, number>> = {};
  if (includedExams.length === 0 || netPaidPaise <= 0) {
    return { MTS: 0, POSTMAN: 0, PA: 0 };
  }
  const weights = includedExams.map((ex) => ({
    exam: ex,
    weight: STANDALONE_PRICES_INR.test_batch[ex] || 1,
  }));
  const totalWeight = weights.reduce((s, w) => s + w.weight, 0);
  let allocatedSum = 0;
  weights.forEach((w, idx) => {
    if (idx === weights.length - 1) {
      result[w.exam] = Math.max(0, netPaidPaise - allocatedSum);
    } else {
      const share = Math.floor((netPaidPaise * w.weight) / totalWeight);
      result[w.exam] = share;
      allocatedSum += share;
    }
  });
  return {
    MTS: result.MTS || 0,
    POSTMAN: result.POSTMAN || 0,
    PA: result.PA || 0,
  };
}

export const DEFAULT_EXAM_CYCLES: Record<PurchasableExamCode, ExamCycleConfig> = {
  MTS: {
    examCategory: 'MTS',
    cycleId: 'MTS-2026-CYCLE-1',
    examYear: 2026,
    notificationRef: 'Department of Posts LDCE/Competitive Exam Cycle (TBA)',
    examDate: null,
    revisedExamDate: null,
    courseAccessExpiry: null,
    status: 'UPCOMING_TBA',
    updatedAt: EFFECTIVE_DATE,
  },
  POSTMAN: {
    examCategory: 'POSTMAN',
    cycleId: 'POSTMAN-2026-CYCLE-1',
    examYear: 2026,
    notificationRef: 'Department of Posts LDCE/Competitive Exam Cycle (TBA)',
    examDate: null,
    revisedExamDate: null,
    courseAccessExpiry: null,
    status: 'UPCOMING_TBA',
    updatedAt: EFFECTIVE_DATE,
  },
  PA: {
    examCategory: 'PA',
    cycleId: 'PA-2026-CYCLE-1',
    examYear: 2026,
    notificationRef: 'Department of Posts LGO/PA-SA Exam Cycle (TBA)',
    examDate: null,
    revisedExamDate: null,
    courseAccessExpiry: null,
    status: 'UPCOMING_TBA',
    updatedAt: EFFECTIVE_DATE,
  },
};

function makePackage(
  id: string,
  name: string,
  courseType: CourseType,
  includedExams: PurchasableExamCode[],
  priceInr: number
): CoursePackageConfig {
  const standaloneTotalInr = includedExams.reduce(
    (sum, ex) => sum + STANDALONE_PRICES_INR[courseType][ex],
    0
  );
  const combinationSavingsInr = Math.max(0, standaloneTotalInr - priceInr);
  const isComplete = courseType === 'complete';

  return {
    id,
    name,
    courseType,
    includedExams,
    priceInPaise: priceInr * 100,
    priceInr,
    standaloneTotalInr,
    combinationSavingsInr,
    currency: 'INR',
    validityType: isComplete ? 'exam_cycle' : 'fixed_days',
    validityDays: isComplete ? null : TEST_BATCH_VALIDITY_DAYS,
    examCycleLabel: isComplete
      ? 'Valid until the applicable examination. Examination date to be announced.'
      : '90 days from successful payment activation',
    features: {
      videoAccess: isComplete ? 'all_premium' : 'free_only',
      premiumPdfAccess: isComplete,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      pyqAccess: true,
      reasoningAccess: includedExams.includes('PA'),
      bookmarksAndMistakes: true,
      analytics: true,
      trilingualSupport: true,
    },
    isActive: true,
    isPublished: true,
    effectiveDate: EFFECTIVE_DATE,
    pricingVersion: PRICING_VERSION,
  };
}

/**
 * All 14 Approved Purchasable Packages (7 Complete Courses + 7 Test Batches).
 */
export const COURSE_PACKAGES: CoursePackageConfig[] = [
  // 7 Complete Course Packages
  makePackage('complete_mts', 'MTS Complete Course', 'complete', ['MTS'], 1999),
  makePackage('complete_postman', 'Postman / Mail Guard Complete Course', 'complete', ['POSTMAN'], 2499),
  makePackage('complete_pa', 'PA / SA Complete Course', 'complete', ['PA'], 3499),
  makePackage('complete_postman_mts', 'Postman / MG + MTS Complete Course', 'complete', ['POSTMAN', 'MTS'], 2999),
  makePackage('complete_pa_mts', 'PA / SA + MTS Complete Course', 'complete', ['PA', 'MTS'], 3999),
  makePackage('complete_pa_postman', 'PA / SA + Postman / MG Complete Course', 'complete', ['PA', 'POSTMAN'], 4499),
  makePackage('complete_pa_postman_mts', 'PA / SA + Postman / MG + MTS Complete Course', 'complete', ['PA', 'POSTMAN', 'MTS'], 4999),

  // 7 Test Batch Packages
  makePackage('test_mts', 'MTS Test Batch', 'test_batch', ['MTS'], 199),
  makePackage('test_postman', 'Postman / Mail Guard Test Batch', 'test_batch', ['POSTMAN'], 249),
  makePackage('test_pa', 'PA / SA Test Batch', 'test_batch', ['PA'], 399),
  makePackage('test_postman_mts', 'Postman / MG + MTS Test Batch', 'test_batch', ['POSTMAN', 'MTS'], 348),
  makePackage('test_pa_mts', 'PA / SA + MTS Test Batch', 'test_batch', ['PA', 'MTS'], 498),
  makePackage('test_pa_postman', 'PA / SA + Postman / MG Test Batch', 'test_batch', ['PA', 'POSTMAN'], 548),
  makePackage('test_pa_postman_mts', 'PA / SA + Postman / MG + MTS Test Batch', 'test_batch', ['PA', 'POSTMAN', 'MTS'], 647),
];

export function getCoursePackageById(packageId: string): CoursePackageConfig | undefined {
  return COURSE_PACKAGES.find((p) => p.id === packageId && p.isActive && p.isPublished);
}

/**
 * Authoritative package resolver from courseType + selected examinations.
 * Explicitly rejects IP / GROUP B ("Coming Soon") and unsupported combinations.
 */
export function resolveApprovedPackage(
  courseType: CourseType,
  rawExams: string[]
): { ok: true; pkg: CoursePackageConfig } | { ok: false; code: string; error: string } {
  const normalized = Array.from(new Set(rawExams.map((e) => String(e || '').trim().toUpperCase()))).filter(Boolean);

  if (normalized.some((e) => e === 'IP' || e === 'GROUP B' || e === 'GROUP_B')) {
    return {
      ok: false,
      code: 'IP_COURSE_COMING_SOON',
      error: 'Inspector of Posts (IP) courses are Coming Soon and are not available for purchase.',
    };
  }

  const validSet = new Set<PurchasableExamCode>();
  for (const e of normalized) {
    if (e === 'MTS' || e === 'POSTMAN' || e === 'PA') {
      validSet.add(e);
    } else {
      return { ok: false, code: 'INVALID_EXAM_CATEGORY', error: `Unsupported examination category: ${e}` };
    }
  }

  if (validSet.size === 0) {
    return { ok: false, code: 'NO_EXAM_SELECTED', error: 'Select at least one examination (MTS, POSTMAN, or PA).' };
  }

  const match = COURSE_PACKAGES.find(
    (p) =>
      p.courseType === courseType &&
      p.includedExams.length === validSet.size &&
      p.includedExams.every((ex) => validSet.has(ex))
  );

  if (!match) {
    return { ok: false, code: 'INVALID_PACKAGE', error: 'Selected course package is not available.' };
  }

  return { ok: true, pkg: match };
}

/**
 * Format timestamp in Asia/Kolkata for consistent student & admin display.
 */
export function formatIstDate(value: Date | string | null | undefined): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getCycleValidityDisplay(cycle?: ExamCycleConfig | null): string {
  const effectiveDate = cycle?.revisedExamDate || cycle?.examDate || cycle?.courseAccessExpiry;
  if (!effectiveDate) {
    return 'Valid until the applicable examination. Examination date to be announced.';
  }
  const formatted = formatIstDate(effectiveDate);
  if (cycle?.revisedExamDate) {
    return `Valid until revised examination (${formatted})`;
  }
  return `Valid until applicable examination (${formatted})`;
}
