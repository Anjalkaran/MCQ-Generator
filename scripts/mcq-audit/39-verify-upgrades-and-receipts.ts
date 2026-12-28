/**
 * LOCAL UNIT & PDF RECEIPT REGRESSION SUITE (§3, §5, §9, §10, §11)
 */

import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  COURSE_PACKAGES,
  UPGRADE_POLICY,
  allocateCombinedTestBatchCreditPaise,
} from '../../src/lib/subscriptions/course-catalog';
import {
  buildReceiptDataFromPaymentDoc,
  generatePaymentReceiptPdfBytes,
} from '../../src/lib/subscriptions/receipt-pdf';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS | ${name}`);
}

// 1. All 7 standard same-package upgrade calculations
check('all_7_standard_upgrade_amounts', () => {
  const pairs: Array<[string, string, number]> = [
    ['test_mts', 'complete_mts', 180000],
    ['test_postman', 'complete_postman', 225000],
    ['test_pa', 'complete_pa', 310000],
    ['test_postman_mts', 'complete_postman_mts', 265100],
    ['test_pa_mts', 'complete_pa_mts', 350100],
    ['test_pa_postman', 'complete_pa_postman', 395100],
    ['test_pa_postman_mts', 'complete_pa_postman_mts', 435200],
  ];
  for (const [tbId, ccId, expectedUpgradePaise] of pairs) {
    const tb = COURSE_PACKAGES.find((p) => p.id === tbId)!;
    const cc = COURSE_PACKAGES.find((p) => p.id === ccId)!;
    assert.strictEqual(cc.priceInPaise - tb.priceInPaise, expectedUpgradePaise);
    assert.strictEqual((UPGRADE_POLICY.standardUpgradeExamplesPaise as any)[ccId], expectedUpgradePaise);
  }
});

// 2. Deterministic combined-to-partial credit allocation (never exceeds original payment)
check('combined_to_partial_credit_allocation_exact', () => {
  const alloc2 = allocateCombinedTestBatchCreditPaise(['POSTMAN', 'MTS'], 34800);
  assert.strictEqual(alloc2.POSTMAN + alloc2.MTS, 34800);
  assert.ok(alloc2.POSTMAN > alloc2.MTS);

  const alloc3 = allocateCombinedTestBatchCreditPaise(['PA', 'POSTMAN', 'MTS'], 64700);
  assert.strictEqual(alloc3.PA + alloc3.POSTMAN + alloc3.MTS, 64700);
  assert.ok(alloc3.PA > alloc3.POSTMAN && alloc3.POSTMAN > alloc3.MTS);
});

// 3. Receipt PDF generation + Non-GST labeling + Incomplete record rejection
check('receipt_pdf_generation_and_incomplete_rejection', () => {
  const incomplete = buildReceiptDataFromPaymentDoc('pay_pending', { status: 'failed', amountInPaise: 199900 });
  assert.strictEqual(incomplete, null);

  const valid = buildReceiptDataFromPaymentDoc('pay_test_upgrade_01', {
    paymentId: 'pay_test_upgrade_01',
    orderId: 'order_test_upgrade_01',
    userId: 'stu_1',
    userName: 'Anbu Selvan',
    planId: 'complete_mts',
    planName: 'MTS Complete Course (Upgrade)',
    courseType: 'complete',
    includedExams: ['MTS'],
    amountInPaise: 180000,
    currency: 'INR',
    status: 'verified',
    isUpgrade: true,
    originalPackagePricePaise: 199900,
    appliedUpgradeCreditPaise: 19900,
    verifiedAt: new Date().toISOString(),
  });
  assert.ok(valid);
  const pdfBytes = generatePaymentReceiptPdfBytes(valid!);
  const header = Buffer.from(pdfBytes.slice(0, 5)).toString('ascii');
  assert.strictEqual(header, '%PDF-');
  const rawAscii = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(rawAscii.includes('PAYMENT RECEIPT'));
  assert.ok(!rawAscii.includes('GST Tax Invoice'));

  // Save sample PDF receipt for owner review
  const outPdf = path.join(process.cwd(), 'docs', 'academy-v2', 'SAMPLE_PAYMENT_RECEIPT.pdf');
  fs.writeFileSync(outPdf, pdfBytes);
});

console.log(`\nALL ${passed}/${passed} UPGRADE & RECEIPT UNIT TESTS PASSED.`);
