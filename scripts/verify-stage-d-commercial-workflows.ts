import assert from 'node:assert/strict';
import admin from 'firebase-admin';
import {
  bookIndiaPostShipment,
  buildCodBookingPayload,
  DEFAULT_INDIA_POST_COD_CONFIG,
  mapIndiaPostEventToState,
  recordManualShipmentFallback,
  validatePinServiceability,
} from '../src/lib/shipping/india-post';
import {
  dispatchTransactionalNotification,
  renderNotificationMessage,
} from '../src/lib/notifications/transactional';
import {
  allocateNextInvoiceNumber,
  assertTaxConfigApprovedForLive,
  calculateLineTax,
  DEFAULT_UNAPPROVED_TAX_CONFIG,
} from '../src/lib/tax/tax-engine';

const PROJECT_ID = 'anjalkaran-stage-d-test';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';

if (!admin.apps.length) {
  admin.initializeApp({ projectId: PROJECT_ID });
}
const db = admin.firestore();

async function main() {
  // 1. D1: PIN serviceability & restricted PIN
  assert.equal(validatePinServiceability('600001').ok, true);
  assert.equal(validatePinServiceability('000123').ok, false);
  assert.equal(validatePinServiceability('600001', ['600001']).ok, false);

  // 2. D1: COD validation & official parameter mapping
  const codDisabled = buildCodBookingPayload({
    product: 'SPEED_POST',
    codAmountPaise: 50000,
    codConfig: DEFAULT_INDIA_POST_COD_CONFIG,
  });
  assert.equal(codDisabled.ok, false);
  if (!codDisabled.ok) assert.equal(codDisabled.code, 'COD_DISABLED');

  const enabledCodConfig = {
    ...DEFAULT_INDIA_POST_COD_CONFIG,
    enabled: true,
    confirmedByIndiaPost: true,
    minCodPaise: 10000,
    maxCodPaise: 500000,
    codFeeFlatPaise: 2500,
  };
  const codOk = buildCodBookingPayload({
    product: 'SPEED_POST',
    codAmountPaise: 49900,
    codConfig: enabledCodConfig,
  });
  assert.equal(codOk.ok, true);
  if (codOk.ok) {
    assert.equal(codOk.codFields.codr_cod, 'Y');
    assert.equal(codOk.codFields.value_for_codr_cod, 499);
    assert.equal(codOk.codFields.COD, 'Y');
    assert.equal(codOk.codFields.CODVALUE, 499);
    assert.equal(codOk.codFeePaise, 2500);
  }

  // 3. D1: Live mode blocked without credentials/confirmation; Sandbox idempotent booking
  const liveBlocked = await bookIndiaPostShipment(db, {
    orderRef: 'ORD-LIVE-1',
    idempotencyKey: 'idem-live-1',
    product: 'SPEED_POST',
    weightGrams: 500,
    destinationPin: '600001',
    isCod: true,
    codAmountPaise: 49900,
    mode: 'live',
    codConfig: enabledCodConfig,
  });
  assert.equal(liveBlocked.ok, false);
  if (!liveBlocked.ok) assert.equal(liveBlocked.code, 'AWAITING_INDIA_POST_CONFIRMATION');

  const sb1 = await bookIndiaPostShipment(db, {
    orderRef: 'ORD-SB-1',
    idempotencyKey: 'idem-sb-1',
    product: 'SPEED_POST',
    weightGrams: 500,
    destinationPin: '600001',
    isCod: true,
    codAmountPaise: 49900,
    mode: 'sandbox',
    codConfig: enabledCodConfig,
  });
  assert.equal(sb1.ok, true);
  if (sb1.ok) assert.equal(sb1.duplicate, false);

  const sbDup = await bookIndiaPostShipment(db, {
    orderRef: 'ORD-SB-1',
    idempotencyKey: 'idem-sb-1',
    product: 'SPEED_POST',
    weightGrams: 500,
    destinationPin: '600001',
    isCod: true,
    codAmountPaise: 49900,
    mode: 'sandbox',
    codConfig: enabledCodConfig,
  });
  assert.equal(sbDup.ok, true);
  if (sbDup.ok) assert.equal(sbDup.duplicate, true);

  // 4. D1: State machine & unknown event handling + manual fallback
  assert.deepEqual(mapIndiaPostEventToState('OUT_FOR_DELIVERY', 'IN_TRANSIT'), {
    state: 'OUT_FOR_DELIVERY',
    unknownEvent: false,
  });
  assert.deepEqual(mapIndiaPostEventToState('RETURN_TO_SENDER', 'DELIVERY_FAILED'), {
    state: 'RETURNED',
    unknownEvent: false,
  });
  assert.deepEqual(mapIndiaPostEventToState('UNMAPPED_EVENT_XYZ', 'IN_TRANSIT'), {
    state: 'IN_TRANSIT',
    unknownEvent: true,
  });
  const manual = await recordManualShipmentFallback(db, {
    orderRef: 'ORD-MAN-1',
    articleNumber: 'ET123456789IN',
    product: 'REGISTERED_PARCEL',
    bookingDate: '2026-12-27',
    shippingChargesPaise: 6000,
    codAmountPaise: 0,
    actorEmail: 'admin@anjalkaran.com',
  });
  assert.equal(manual.state, 'DISPATCHED');

  // 5. D3: Transactional WhatsApp & Email (EN/TA/HI, consent, validation, idempotency)
  const taMsg = renderNotificationMessage('BOOK_ORDER_CONFIRMATION', 'ta', { orderRef: 'BK-001' });
  assert.ok(taMsg.body.includes('BK-001'));
  const noConsent = await dispatchTransactionalNotification(db, {
    eventType: 'BOOK_ORDER_CONFIRMATION',
    channel: 'WHATSAPP',
    recipient: '9876543210',
    idempotencyKey: 'notif-no-consent',
    consentGranted: false,
    mode: 'mock',
  });
  assert.equal(noConsent.ok, false);

  const notif1 = await dispatchTransactionalNotification(db, {
    eventType: 'BOOK_ORDER_CONFIRMATION',
    channel: 'EMAIL',
    recipient: 'student@test.local',
    language: 'hi',
    idempotencyKey: 'notif-1',
    consentGranted: true,
    variables: { orderRef: 'BK-001' },
    mode: 'mock',
  });
  assert.equal(notif1.ok, true);
  if (notif1.ok) assert.equal(notif1.duplicate, false);

  const notifDup = await dispatchTransactionalNotification(db, {
    eventType: 'BOOK_ORDER_CONFIRMATION',
    channel: 'EMAIL',
    recipient: 'student@test.local',
    language: 'hi',
    idempotencyKey: 'notif-1',
    consentGranted: true,
    variables: { orderRef: 'BK-001' },
    mode: 'mock',
  });
  assert.equal(notifDup.ok, true);
  if (notifDup.ok) assert.equal(notifDup.duplicate, true);

  // 6. D4: Tax engine, accountant approval gate, and sequential invoice numbering
  const taxGate = assertTaxConfigApprovedForLive(DEFAULT_UNAPPROVED_TAX_CONFIG);
  assert.equal(taxGate.ok, false);
  const intraState = calculateLineTax({
    amountPaise: 118000,
    rule: { category: 'COMPLETE_COURSE', gstRateBps: 1800, hsnOrSac: '999293', taxMode: 'INCLUSIVE', exempt: false },
    sellerState: 'Tamil Nadu',
    customerState: 'Tamil Nadu',
  });
  assert.equal(intraState.taxablePaise, 100000);
  assert.equal(intraState.taxPaise, 18000);
  assert.equal(intraState.cgstPaise, 9000);
  assert.equal(intraState.sgstPaise, 9000);
  assert.equal(intraState.igstPaise, 0);

  const inv1 = await allocateNextInvoiceNumber(db, { financialYear: '2026-27', kind: 'INVOICE', isTestMode: true });
  const inv2 = await allocateNextInvoiceNumber(db, { financialYear: '2026-27', kind: 'INVOICE', isTestMode: true });
  assert.equal(inv1, 'TEST-INV-2026-27-00001');
  assert.equal(inv2, 'TEST-INV-2026-27-00002');

  console.log('STAGE D COMMERCIAL WORKFLOWS: ALL CHECKS PASS');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
