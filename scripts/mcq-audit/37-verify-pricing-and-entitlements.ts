/**
 * STEP 5A: COMPREHENSIVE PRICING MASTER & ENTITLEMENT REGRESSION SUITE
 *
 * Tests all 14 package paise amounts, IP server-side rejection, exam-specific isolation,
 * Test Batch 90-day expiry & video/PDF blocks, Complete Course exam-cycle validity & postponement,
 * Legacy Pro preservation + mixed legacy/new entitlements, and refund isolation.
 */

import * as assert from 'assert';
import {
  COURSE_PACKAGES,
  DEFAULT_EXAM_CYCLES,
  resolveApprovedPackage,
} from '../../src/lib/subscriptions/course-catalog';
import {
  hasAnyActiveMcqAccess,
  hasExamPremiumPdfAccess,
  hasExamVideoAccess,
  resolveExamEntitlement,
} from '../../src/lib/subscriptions/entitlements';

const EXPECTED_PAISE: Record<string, number> = {
  complete_mts: 199900,
  complete_postman: 249900,
  complete_pa: 349900,
  complete_postman_mts: 299900,
  complete_pa_mts: 399900,
  complete_pa_postman: 449900,
  complete_pa_postman_mts: 499900,
  test_mts: 19900,
  test_postman: 24900,
  test_pa: 39900,
  test_postman_mts: 34800,
  test_pa_mts: 49800,
  test_pa_postman: 54800,
  test_pa_postman_mts: 64700,
};

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS | ${name}`);
}

// 1. All 14 package paise amounts
check('all_14_packages_paise_exact', () => {
  assert.strictEqual(COURSE_PACKAGES.length, 14);
  for (const [id, expected] of Object.entries(EXPECTED_PAISE)) {
    const pkg = COURSE_PACKAGES.find((p) => p.id === id);
    assert.ok(pkg, `Missing package ${id}`);
    assert.strictEqual(pkg.priceInPaise, expected, `Mismatch for ${id}`);
    assert.strictEqual(pkg.currency, 'INR');
  }
});

// 2. Package resolver + deselection + combination savings
check('combo_resolver_and_deselection', () => {
  const combo = resolveApprovedPackage('complete', ['PA', 'MTS']);
  assert.ok(combo.ok);
  assert.strictEqual(combo.pkg.id, 'complete_pa_mts');
  assert.strictEqual(combo.pkg.priceInPaise, 399900);
  assert.strictEqual(combo.pkg.combinationSavingsInr, 1499);

  // Deselect MTS -> Postman only
  const single = resolveApprovedPackage('test_batch', ['POSTMAN']);
  assert.ok(single.ok);
  assert.strictEqual(single.pkg.id, 'test_postman');
  assert.strictEqual(single.pkg.priceInPaise, 24900);
  assert.strictEqual(single.pkg.combinationSavingsInr, 0);
});

// 3. IP Coming Soon strictly rejected
check('ip_purchase_strictly_rejected', () => {
  const ip1 = resolveApprovedPackage('complete', ['IP']);
  assert.strictEqual(ip1.ok, false);
  if (!ip1.ok) assert.strictEqual(ip1.code, 'IP_COURSE_COMING_SOON');

  const ipCombo = resolveApprovedPackage('test_batch', ['PA', 'IP']);
  assert.strictEqual(ipCombo.ok, false);
});

// 4. Exam-specific isolation (PA Complete does NOT grant MTS/POSTMAN)
check('exam_specific_isolation_pa_only', () => {
  const user = {
    isPro: true,
    activePlanId: 'complete_pa',
    examEntitlements: {
      PA: {
        examCategory: 'PA',
        courseType: 'complete',
        packageId: 'complete_pa',
        status: 'active',
        purchasedAt: new Date().toISOString(),
        validUntil: null,
      },
    },
  };
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'PA'), true);
  assert.strictEqual(hasExamVideoAccess(user, 'PA'), true);
  assert.strictEqual(hasExamPremiumPdfAccess(user, 'PA'), true);
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'MTS'), false);
  assert.strictEqual(hasExamVideoAccess(user, 'MTS'), false);
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'POSTMAN'), false);
});

// 5. Test Batch allows MCQs/tests, blocks video & premium PDFs
check('test_batch_blocks_video_and_pdf', () => {
  const future = new Date(Date.now() + 89 * 86_400_000).toISOString();
  const user = {
    isPro: true,
    activePlanId: 'test_mts',
    examEntitlements: {
      MTS: {
        examCategory: 'MTS',
        courseType: 'test_batch',
        packageId: 'test_mts',
        status: 'active',
        purchasedAt: new Date().toISOString(),
        validUntil: future,
      },
    },
  };
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'MTS'), true);
  assert.strictEqual(hasExamVideoAccess(user, 'MTS'), false);
  assert.strictEqual(hasExamPremiumPdfAccess(user, 'MTS'), false);
});

// 6. Independent exam-cycle expiries + postponement
check('independent_exam_cycle_expiries_and_postponement', () => {
  const user = {
    isPro: true,
    activePlanId: 'complete_postman_mts',
    examEntitlements: {
      MTS: {
        examCategory: 'MTS',
        courseType: 'complete',
        packageId: 'complete_postman_mts',
        status: 'active',
        purchasedAt: new Date().toISOString(),
        validUntil: null,
      },
      POSTMAN: {
        examCategory: 'POSTMAN',
        courseType: 'complete',
        packageId: 'complete_postman_mts',
        status: 'active',
        purchasedAt: new Date().toISOString(),
        validUntil: null,
      },
    },
  };
  const cycles = {
    ...DEFAULT_EXAM_CYCLES,
    MTS: { ...DEFAULT_EXAM_CYCLES.MTS, courseAccessExpiry: new Date(Date.now() - 86_400_000).toISOString(), status: 'COMPLETED' as const },
    POSTMAN: { ...DEFAULT_EXAM_CYCLES.POSTMAN, revisedExamDate: new Date(Date.now() + 60 * 86_400_000).toISOString(), courseAccessExpiry: new Date(Date.now() + 60 * 86_400_000).toISOString(), status: 'POSTPONED' as const },
  };
  const mtsRes = resolveExamEntitlement(user, 'MTS', cycles);
  const pmRes = resolveExamEntitlement(user, 'POSTMAN', cycles);
  assert.strictEqual(mtsRes.hasAccess, false);
  assert.strictEqual(mtsRes.status, 'expired');
  assert.strictEqual(pmRes.hasAccess, true);
  assert.strictEqual(pmRes.status, 'active');
  assert.ok(pmRes.validityLabel.includes('revised examination'));
});

// 7. Legacy Pro preservation (production schema without examEntitlements/planTier) & mixed entitlement
check('legacy_pro_preserved_and_mixed_entitlement', () => {
  const legacyProdUser = {
    isPro: true,
    examCategory: 'MTS',
    subscribedCategory: 'POSTMAN',
    proValidUntil: new Date(Date.now() + 20 * 86_400_000).toISOString(),
  };
  assert.strictEqual(hasAnyActiveMcqAccess(legacyProdUser, 'MTS'), true);
  assert.strictEqual(hasAnyActiveMcqAccess(legacyProdUser, 'POSTMAN'), true);
  assert.strictEqual(hasAnyActiveMcqAccess(legacyProdUser, 'PA'), false);
  assert.strictEqual(hasExamPremiumPdfAccess(legacyProdUser, 'POSTMAN'), true);
  assert.strictEqual(hasExamVideoAccess(legacyProdUser, 'POSTMAN'), false);

  // Mixed: Legacy Pro + new PA Complete Course
  const mixed = {
    ...legacyProdUser,
    examEntitlements: {
      PA: {
        examCategory: 'PA',
        courseType: 'complete',
        packageId: 'complete_pa',
        status: 'active',
        purchasedAt: new Date().toISOString(),
        validUntil: null,
      },
    },
  };
  assert.strictEqual(hasExamVideoAccess(mixed, 'PA'), true);
  assert.strictEqual(hasAnyActiveMcqAccess(mixed, 'MTS'), true);
});

// 8. Refunded course revoked without revoking unrelated purchased course
check('refund_isolation_preserves_other_courses', () => {
  const user = {
    isPro: true,
    activePlanId: 'complete_pa',
    examEntitlements: {
      MTS: { examCategory: 'MTS', courseType: 'test_batch', packageId: 'test_mts', status: 'refunded' as const, purchasedAt: new Date().toISOString(), validUntil: null, paymentId: 'pay_1' },
      PA: { examCategory: 'PA', courseType: 'complete', packageId: 'complete_pa', status: 'active' as const, purchasedAt: new Date().toISOString(), validUntil: null, paymentId: 'pay_2' },
    },
  };
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'MTS'), false);
  assert.strictEqual(hasAnyActiveMcqAccess(user, 'PA'), true);
  assert.strictEqual(hasExamVideoAccess(user, 'PA'), true);
});

console.log(`\nALL ${passed}/${passed} PRICING & ENTITLEMENT TESTS PASSED.`);
