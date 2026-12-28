import admin from 'firebase-admin';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCustomToken, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const PROJECT_ID = 'quizwiz-be479';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';

if (!admin.apps.length) {
  admin.initializeApp({ projectId: PROJECT_ID });
}
const adminAuth = admin.auth();
const adminDb = admin.firestore();

const results = [];
async function check(name, shouldAllow, fn) {
  try {
    await fn();
    if (!shouldAllow) {
      results.push({ name, status: 'FAIL', detail: 'Expected DENY but succeeded' });
      throw new Error(`Security violation: ${name}`);
    }
    results.push({ name, status: 'PASS', detail: 'Allowed' });
  } catch (err) {
    if (shouldAllow) {
      results.push({ name, status: 'FAIL', detail: `Expected ALLOW: ${err?.code || err?.message}` });
      throw err;
    }
    const code = String(err?.code || err?.message || '');
    if (!code.includes('permission-denied') && !code.includes('unauthenticated')) {
      results.push({ name, status: 'FAIL', detail: `Unexpected error: ${code}` });
      throw err;
    }
    results.push({ name, status: 'PASS', detail: `Denied (${code})` });
  }
}

async function createClient(uid, claims = {}) {
  const app = initializeApp(
    { apiKey: 'demo-key', authDomain: `${PROJECT_ID}.firebaseapp.com`, projectId: PROJECT_ID },
    `exp-${uid}-${Math.random()}`
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  if (uid !== 'unauth') {
    const token = await adminAuth.createCustomToken(uid, claims);
    await signInWithCustomToken(auth, token);
  }
  return { app, auth, db };
}

async function main() {
  // Seed commercial Stage D/E documents via Admin SDK
  await Promise.all([
    adminDb.doc('bookOrders/ORD-A').set({ userId: 'studentA', totalPaise: 50000, paymentStatus: 'PAID' }),
    adminDb.doc('bookOrders/ORD-B').set({ userId: 'studentB', totalPaise: 60000, paymentStatus: 'PAID' }),
    adminDb.doc('bookStockReservations/RES-1').set({ bookId: 'b1', qty: 1 }),
    adminDb.doc('shipmentBookings/SHIP-1').set({ orderRef: 'ORD-A', articleNumber: 'IN123456789IN', state: 'BOOKED' }),
    adminDb.doc('notificationDispatches/NOTIF-1').set({ eventType: 'BOOK_ORDER_CONFIRMATION', status: 'MOCK_DISPATCHED' }),
    adminDb.doc('invoiceCounters/TEST_INVOICE_2026-27').set({ lastSeq: 1 }),
    adminDb.doc('refundRequests/REF-A').set({ userId: 'studentA', orderRef: 'ORD-A', status: 'PENDING_REVIEW' }),
    adminDb.doc('refundRequests/REF-B').set({ userId: 'studentB', orderRef: 'ORD-B', status: 'PENDING_REVIEW' }),
    adminDb.doc('paymentOrders/PO-B').set({ userId: 'studentB', amountPaise: 199900 }),
  ]);

  const unauth = await createClient('unauth');
  const studentA = await createClient('studentA', { email: 'studenta@test.local' });
  const studentB = await createClient('studentB', { email: 'studentb@test.local' });
  const adminClient = await createClient('admin1', { email: 'admin@anjalkaran.com', admin: true });

  // Commercial collections cross-account & privilege escalation checks
  await check('unauth_read_bookOrders_denied', false, () => getDoc(doc(unauth.db, 'bookOrders/ORD-A')));
  await check('studentA_read_own_bookOrder_allowed', true, () => getDoc(doc(studentA.db, 'bookOrders/ORD-A')));
  await check('studentA_read_studentB_bookOrder_denied', false, () => getDoc(doc(studentA.db, 'bookOrders/ORD-B')));
  await check('studentA_write_bookOrder_denied', false, () => updateDoc(doc(studentA.db, 'bookOrders/ORD-A'), { paymentStatus: 'PAID' }));
  await check('studentA_read_stockReservation_denied', false, () => getDoc(doc(studentA.db, 'bookStockReservations/RES-1')));
  await check('studentA_write_stockReservation_denied', false, () => setDoc(doc(studentA.db, 'bookStockReservations/RES-X'), { qty: 99 }));
  await check('studentA_read_shipmentBooking_denied', false, () => getDoc(doc(studentA.db, 'shipmentBookings/SHIP-1')));
  await check('studentA_tamper_shipmentBooking_denied', false, () => updateDoc(doc(studentA.db, 'shipmentBookings/SHIP-1'), { state: 'DELIVERED' }));
  await check('studentA_read_notificationDispatch_denied', false, () => getDoc(doc(studentA.db, 'notificationDispatches/NOTIF-1')));
  await check('studentA_create_notificationDispatch_denied', false, () => setDoc(doc(studentA.db, 'notificationDispatches/FAKE'), { status: 'MOCK_DISPATCHED' }));
  await check('studentA_read_invoiceCounter_denied', false, () => getDoc(doc(studentA.db, 'invoiceCounters/TEST_INVOICE_2026-27')));
  await check('studentA_tamper_invoiceCounter_denied', false, () => updateDoc(doc(studentA.db, 'invoiceCounters/TEST_INVOICE_2026-27'), { lastSeq: 999 }));
  await check('studentA_read_own_refundRequest_allowed', true, () => getDoc(doc(studentA.db, 'refundRequests/REF-A')));
  await check('studentA_read_studentB_refundRequest_denied', false, () => getDoc(doc(studentA.db, 'refundRequests/REF-B')));
  await check('studentA_approve_own_refundRequest_denied', false, () => updateDoc(doc(studentA.db, 'refundRequests/REF-A'), { status: 'APPROVED_PENDING_REFUND' }));
  await check('studentA_read_studentB_paymentOrder_denied', false, () => getDoc(doc(studentA.db, 'paymentOrders/PO-B')));
  await check('admin_read_shipmentBooking_allowed', true, () => getDoc(doc(adminClient.db, 'shipmentBookings/SHIP-1')));
  await check('admin_read_notificationDispatch_allowed', true, () => getDoc(doc(adminClient.db, 'notificationDispatches/NOTIF-1')));
  await check('admin_read_invoiceCounter_allowed', true, () => getDoc(doc(adminClient.db, 'invoiceCounters/TEST_INVOICE_2026-27')));
  await check('admin_read_refundRequest_allowed', true, () => getDoc(doc(adminClient.db, 'refundRequests/REF-B')));

  console.log(`\nEXPANDED COMMERCIAL SECURITY MATRIX: ${results.length}/${results.length} PASS`);
  await Promise.all([unauth, studentA, studentB, adminClient].map((c) => signOut(c.auth).catch(() => {}).then(() => deleteApp(c.app))));
  process.exit(0);
}

main().catch((e) => {
  console.error('EXPANDED SECURITY MATRIX FAILED:', e);
  process.exit(1);
});
