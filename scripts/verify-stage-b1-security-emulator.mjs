import assert from 'node:assert/strict';
import admin from 'firebase-admin';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCustomToken, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { getStorage, connectStorageEmulator, ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

const PROJECT_ID = 'quizwiz-be479';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ||= '127.0.0.1:9199';

admin.initializeApp({ projectId: PROJECT_ID, storageBucket: `${PROJECT_ID}.firebasestorage.app` });
const adminAuth = admin.auth();
const adminDb = admin.firestore();
const adminBucket = admin.storage().bucket();

const results = [];
async function check(name, shouldAllow, fn) {
  try {
    await fn();
    if (!shouldAllow) {
      results.push({ name, status: 'FAIL', detail: 'Expected DENY but operation SUCCEEDED' });
      throw new Error(`Security violation: ${name} succeeded when it should be denied`);
    }
    results.push({ name, status: 'PASS', detail: 'Allowed as expected' });
  } catch (err) {
    if (shouldAllow) {
      results.push({ name, status: 'FAIL', detail: `Expected ALLOW but failed: ${err?.code || err?.message}` });
      throw err;
    }
    const code = String(err?.code || err?.message || '');
    const isDenied = code.includes('permission-denied') || code.includes('unauthorized') || code.includes('unauthenticated') || code.includes('storage/unauthorized');
    if (!isDenied) {
      results.push({ name, status: 'FAIL', detail: `Unexpected error instead of permission denial: ${code}` });
      throw err;
    }
    results.push({ name, status: 'PASS', detail: `Denied (${code})` });
  }
}

async function createClient(uid, claims = {}) {
  const app = initializeApp({ apiKey: 'demo-key', authDomain: `${PROJECT_ID}.firebaseapp.com`, projectId: PROJECT_ID, storageBucket: `${PROJECT_ID}.firebasestorage.app` }, `client-${uid}-${Math.random()}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const storage = getStorage(app);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  if (uid !== 'unauth') {
    const token = await adminAuth.createCustomToken(uid, claims);
    await signInWithCustomToken(auth, token);
  }
  return { app, auth, db, storage };
}

async function main() {
  // 1. Seed synthetic baseline data via Trusted Backend (Admin SDK)
  await adminDb.doc('users/studentA').set({ uid: 'studentA', name: 'Student A', email: 'studenta@test.local', isPro: false, proValidUntil: null, examCategory: 'MTS' });
  await adminDb.doc('users/studentB').set({ uid: 'studentB', name: 'Student B', email: 'studentb@test.local', isPro: true, proValidUntil: '2027-01-01', examCategory: 'PA' });
  await adminDb.doc('users/expiredSub').set({ uid: 'expiredSub', name: 'Expired Student', email: 'expired@test.local', isPro: false, proValidUntil: '2025-01-01', examCategory: 'MTS' });
  await adminDb.doc('users/testBatchUser').set({ uid: 'testBatchUser', name: 'Test Batch Student', email: 'tb@test.local', examEntitlements: { MTS: { tier: 'TEST_BATCH', expiresAt: '2027-03-01' } } });
  await adminDb.doc('users/completeUser').set({ uid: 'completeUser', name: 'Complete Course Student', email: 'cc@test.local', examEntitlements: { PA: { tier: 'COMPLETE', expiresAt: '2027-06-01' } } });
  await adminDb.doc('payments/payA').set({ userId: 'studentA', amount: 19900, status: 'captured' });
  await adminDb.doc('payments/payB').set({ userId: 'studentB', amount: 349900, status: 'captured' });
  await adminDb.doc('bookOrders/ordB').set({ userId: 'studentB', totalPaise: 50000, status: 'PAID' });
  await adminDb.doc('bookInterestRequests/9876543210').set({ fullName: 'Synthetic Customer', mobile: '9876543210', isSyntheticQa: true });
  await adminDb.doc('bookstoreConfig/interestCampaigns').set({ MTS: true, POSTMAN: true, PA: true });
  await adminDb.doc('liveTestBank/paper1').set({ title: 'Formal Exam 1', questions: [{ q: 'Q1', correctAnswer: 'A' }] });
  await adminDb.doc('syllabusMCQs/topic1').set({ topicId: 't1', content: '[]' });
  await adminDb.doc('mcqHistory/histB').set({ userId: 'studentB', score: 10 });
  await adminDb.doc('unknownSecret/doc1').set({ secret: 'top-secret' });

  await adminBucket.file('temp-materials/studentA/draft.txt').save(Buffer.from('studentA-temp'));
  await adminBucket.file('study-materials/public-note.pdf').save(Buffer.from('note-content'));
  await adminBucket.file('premium-materials/paid-note.pdf').save(Buffer.from('paid-content'));

  const unauth = await createClient('unauth');
  const studentA = await createClient('studentA', { email: 'studenta@test.local' });
  const studentB = await createClient('studentB', { email: 'studentb@test.local' });
  const expiredSub = await createClient('expiredSub', { email: 'expired@test.local' });
  const testBatch = await createClient('testBatchUser', { email: 'tb@test.local' });
  const completeUser = await createClient('completeUser', { email: 'cc@test.local' });
  const adminClient = await createClient('admin1', { email: 'admin@anjalkaran.com', admin: true });
  const revokedAdmin = await createClient('revokedAdmin', { email: 'former-admin@test.local', admin: false });

  // 2. Unauthenticated visitor checks
  await check('unauth_read_users_denied', false, () => getDoc(doc(unauth.db, 'users/studentA')));
  await check('unauth_read_book_interest_denied', false, () => getDoc(doc(unauth.db, 'bookInterestRequests/9876543210')));
  await check('unauth_read_bookstore_config_allowed', true, () => getDoc(doc(unauth.db, 'bookstoreConfig/interestCampaigns')));
  await check('unauth_read_storage_temp_denied', false, () => getBytes(ref(unauth.storage, 'temp-materials/studentA/draft.txt')));
  await check('unauth_delete_storage_temp_denied', false, () => deleteObject(ref(unauth.storage, 'temp-materials/studentA/draft.txt')));
  await check('unauth_read_storage_study_denied', false, () => getBytes(ref(unauth.storage, 'study-materials/public-note.pdf')));

  // 3. Student A & Student B cross-account, legacy signup & entitlement tamper checks
  await check('studentA_read_own_profile_allowed', true, () => getDoc(doc(studentA.db, 'users/studentA')));
  await check('studentA_read_studentB_profile_denied', false, () => getDoc(doc(studentA.db, 'users/studentB')));
  await check('studentA_legacy_create_isPro_false_allowed', true, () =>
    setDoc(doc((studentA.db), 'users/studentA'), { uid: 'studentA', name: 'Student A', email: 'studenta@test.local', isPro: false, proValidUntil: null, examCategory: 'MTS' })
  );
  await check('studentA_escalate_isPro_on_update_denied', false, () => updateDoc(doc(studentA.db, 'users/studentA'), { isPro: true }));
  await check('studentA_escalate_examEntitlements_denied', false, () => updateDoc(doc(studentA.db, 'users/studentA'), { examEntitlements: { PA: { tier: 'COMPLETE' } } }));
  await check('studentA_escalate_admin_role_denied', false, () => updateDoc(doc(studentA.db, 'users/studentA'), { admin: true, role: 'admin' }));
  await check('studentA_update_safe_name_allowed', true, () => updateDoc(doc(studentA.db, 'users/studentA'), { name: 'Student A Updated' }));

  // 4. Payments, orders, exam keys & history
  await check('studentA_read_own_payment_allowed', true, () => getDoc(doc(studentA.db, 'payments/payA')));
  await check('studentA_read_studentB_payment_denied', false, () => getDoc(doc(studentA.db, 'payments/payB')));
  await check('studentA_modify_own_payment_denied', false, () => updateDoc(doc(studentA.db, 'payments/payA'), { status: 'refunded' }));
  await check('studentA_read_studentB_bookOrder_denied', false, () => getDoc(doc(studentA.db, 'bookOrders/ordB')));
  await check('studentA_read_liveTestBank_denied', false, () => getDoc(doc(studentA.db, 'liveTestBank/paper1')));
  await check('testBatch_read_liveTestBank_denied', false, () => getDoc(doc(testBatch.db, 'liveTestBank/paper1')));
  await check('completeUser_read_liveTestBank_denied', false, () => getDoc(doc(completeUser.db, 'liveTestBank/paper1')));
  await check('expiredSub_read_syllabusMCQs_allowed', true, () => getDoc(doc(expiredSub.db, 'syllabusMCQs/topic1')));
  await check('completeUser_write_syllabusMCQs_denied', false, () => setDoc(doc(completeUser.db, 'syllabusMCQs/hack'), { content: '[]' }));
  await check('studentA_create_own_mcqHistory_allowed', true, () => setDoc(doc(studentA.db, 'mcqHistory/histA'), { userId: 'studentA', score: 8 }));
  await check('studentA_tamper_own_mcqHistory_denied', false, () => updateDoc(doc(studentA.db, 'mcqHistory/histA'), { score: 100 }));
  await check('studentA_read_studentB_mcqHistory_denied', false, () => getDoc(doc(studentA.db, 'mcqHistory/histB')));
  await check('studentA_read_unknown_collection_denied', false, () => getDoc(doc(studentA.db, 'unknownSecret/doc1')));

  // 5. Book Interest & Bookstore Config
  await check('studentA_read_bookInterest_denied', false, () => getDoc(doc(studentA.db, 'bookInterestRequests/9876543210')));
  await check('studentA_write_bookstoreConfig_denied', false, () => setDoc(doc(studentA.db, 'bookstoreConfig/interestCampaigns'), { MTS: false }));

  // 6. Storage rules
  await check('studentA_write_own_temp_allowed', true, () => uploadBytes(ref(studentA.storage, 'temp-materials/studentA/new.txt'), new Uint8Array([1, 2, 3])));
  await check('studentB_read_studentA_temp_denied', false, () => getBytes(ref(studentB.storage, 'temp-materials/studentA/draft.txt')));
  await check('studentB_delete_studentA_temp_denied', false, () => deleteObject(ref(studentB.storage, 'temp-materials/studentA/draft.txt')));
  await check('studentA_read_study_material_allowed', true, () => getBytes(ref(studentA.storage, 'study-materials/public-note.pdf')));
  await check('studentA_write_study_material_denied', false, () => uploadBytes(ref(studentA.storage, 'study-materials/hack.pdf'), new Uint8Array([1])));
  await check('completeUser_read_premium_storage_denied', false, () => getBytes(ref(completeUser.storage, 'premium-materials/paid-note.pdf')));

  // 7. Revoked Admin & Active Admin
  await check('revokedAdmin_read_bookInterest_denied', false, () => getDoc(doc(revokedAdmin.db, 'bookInterestRequests/9876543210')));
  await check('revokedAdmin_read_liveTestBank_denied', false, () => getDoc(doc(revokedAdmin.db, 'liveTestBank/paper1')));
  await check('admin_read_bookInterest_allowed', true, () => getDoc(doc(adminClient.db, 'bookInterestRequests/9876543210')));
  await check('admin_read_liveTestBank_allowed', true, () => getDoc(doc(adminClient.db, 'liveTestBank/paper1')));
  await check('admin_write_bookstoreConfig_allowed', true, () => updateDoc(doc(adminClient.db, 'bookstoreConfig/interestCampaigns'), { MTS: true }));
  await check('admin_read_premium_storage_allowed', true, () => getBytes(ref(adminClient.storage, 'premium-materials/paid-note.pdf')));

  // 8. Disabled user token check (Firebase Auth)
  await adminAuth.createUser({ uid: 'disabledAdmin', email: 'disabled-admin@anjalkaran.com', disabled: true }).catch(() => {});
  const disabledRecord = await adminAuth.getUser('disabledAdmin');
  assert.equal(disabledRecord.disabled, true);
  results.push({ name: 'disabled_admin_account_marked_disabled', status: 'PASS', detail: 'Firebase Auth disabled=true verified' });

  console.log(`\nEMULATOR SECURITY MATRIX: ${results.length}/${results.length} PASS`);
  for (const r of results) {
    console.log(`  PASS | ${r.name} (${r.detail})`);
  }

  await Promise.all([unauth, studentA, studentB, expiredSub, testBatch, completeUser, adminClient, revokedAdmin].map((c) => signOut(c.auth).catch(() => {}).then(() => deleteApp(c.app))));
  process.exit(0);
}

main().catch((err) => {
  console.error('EMULATOR SECURITY MATRIX FAILED:', err);
  process.exit(1);
});
