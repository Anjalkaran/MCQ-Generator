import assert from 'node:assert/strict';
import admin from 'firebase-admin';
import { runAdditiveMigration } from './migrate-prod-to-academy-v2';

const PROJECT_ID = 'anjalkaran-migration-rehearsal';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';

if (!admin.apps.length) {
  admin.initializeApp({ projectId: PROJECT_ID });
}
const db = admin.firestore();

async function main() {
  // Seed 9 synthetic test scenarios
  await Promise.all([
    db.doc('users/free1').set({ uid: 'free1', isPro: false, proValidUntil: null, examCategory: 'MTS' }),
    db.doc('users/pro1').set({ uid: 'pro1', isPro: true, proValidUntil: '2027-06-01', subscribedCategory: 'POSTMAN' }),
    db.doc('users/tb1').set({ uid: 'tb1', isPro: false, examEntitlements: { MTS: { tier: 'TEST_BATCH', expiresAt: '2027-03-01' } } }),
    db.doc('users/exp1').set({ uid: 'exp1', isPro: false, proValidUntil: '2025-01-01', examCategory: 'PA' }),
    db.doc('users/multi1').set({
      uid: 'multi1',
      examEntitlements: {
        MTS: { tier: 'COMPLETE', expiresAt: '2027-09-01' },
        POSTMAN: { tier: 'TEST_BATCH', expiresAt: '2027-03-01' },
      },
    }),
    db.doc('users/admin1').set({ uid: 'admin1', email: 'admin@anjalkaran.com', isPro: true }),
    db.doc('users/newv2').set({ uid: 'newv2', academySchemaVersion: '2026.12.v1', examCategory: 'PA' }),
    db.doc('mcqHistory/h1').set({ userId: 'pro1', score: 18, totalQuestions: 20 }),
    db.doc('bookInterestRequests/9876543210').set({ mobile: '9876543210', selectedExams: ['MTS'] }),
  ]);

  // 1. Dry-run check (zero writes)
  const dry = await runAdditiveMigration(db, {
    projectId: PROJECT_ID,
    dryRun: true,
    confirmExecute: false,
    allowProdMigration: false,
  });
  assert.equal(dry.usersScanned, 7);
  assert.equal(dry.usersAlreadyCompatible, 1);
  assert.equal(dry.usersPlannedAdditiveUpdate, 6);
  assert.equal(dry.usersUpdated, 0);
  assert.equal(dry.configDocsSeeded, 1);
  assert.equal(dry.bookInterestPreserved, 1);
  assert.equal(dry.examHistoryPreserved, 1);

  // 2. Execute in emulator
  const exec1 = await runAdditiveMigration(db, {
    projectId: PROJECT_ID,
    dryRun: false,
    confirmExecute: true,
    allowProdMigration: false,
  });
  assert.equal(exec1.usersUpdated, 6);
  assert.equal(exec1.errors.length, 0);

  // Verify legacy Pro & multi-exam entitlements were NEVER overwritten
  const proAfter = (await db.doc('users/pro1').get()).data();
  assert.ok(proAfter);
  assert.equal(proAfter.isPro, true);
  assert.equal(proAfter.proValidUntil, '2027-06-01');
  assert.equal(proAfter.subscribedCategory, 'POSTMAN');

  const multiAfter = (await db.doc('users/multi1').get()).data();
  assert.ok(multiAfter);
  assert.equal(multiAfter.examEntitlements.MTS.tier, 'COMPLETE');
  assert.equal(multiAfter.examEntitlements.POSTMAN.tier, 'TEST_BATCH');

  // 3. Idempotent second run (0 updates, 0 duplicate records)
  const exec2 = await runAdditiveMigration(db, {
    projectId: PROJECT_ID,
    dryRun: false,
    confirmExecute: true,
    allowProdMigration: false,
  });
  assert.equal(exec2.usersScanned, 7);
  assert.equal(exec2.usersAlreadyCompatible, 7);
  assert.equal(exec2.usersUpdated, 0);
  assert.equal(exec2.configDocsSeeded, 0);

  // 4. Production safety guard check
  await assert.rejects(
    () =>
      runAdditiveMigration(db, {
        projectId: 'quizwiz-be479',
        dryRun: false,
        confirmExecute: true,
        allowProdMigration: false,
      }),
    /Production migration on quizwiz-be479 is blocked/
  );

  console.log('MIGRATION REHEARSAL: ALL 9 SCENARIOS + IDEMPOTENCY + PROD GUARD PASS');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
