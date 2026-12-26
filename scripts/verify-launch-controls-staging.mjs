/**
 * LIVE CLOUD STAGING VERIFICATION: LAUNCH & AVAILABILITY CONTROLS (web:v30)
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function retryFetch(url, opts = {}, retries = 4) {
  for (let i = 1; i <= retries; i++) {
    try {
      return await fetch(url, opts);
    } catch (e) {
      if (i === retries) throw e;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function signInRest(apiKey, email, password) {
  const r = await retryFetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok || !j.idToken) throw new Error(`REST signIn failed for ${email}`);
  return { idToken: j.idToken, uid: j.localId };
}

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');

  const adminAuth = await signInRest(sdk.apiKey, cfg.STAGING_ADMIN_EMAIL, cfg.STAGING_TEST_ACCOUNT_PASS);
  const custAuth = await signInRest(sdk.apiKey, cfg.STAGING_FREE_EMAIL, cfg.STAGING_TEST_ACCOUNT_PASS);
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.idToken}` };
  const custHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${custAuth.idToken}` };

  // 1. Default Launch Controls check
  const lcRes = await retryFetch(`${baseUrl}/api/launch-controls`, { headers: { Authorization: basicAuth } });
  assert.equal(lcRes.status, 200);
  const lcJson = await lcRes.json();
  assert.equal(lcJson.controls.testBatch.MTS, 'OPEN');
  assert.equal(lcJson.controls.completeCourse.MTS, 'COMING_SOON');
  assert.equal(lcJson.controls.printedBookInterest.MTS, 'OPEN');
  assert.equal(lcJson.controls.printedBookSales.MTS, 'COMING_SOON');
  console.log('PASS | 1. Default Launch Controls verified (Test Batch OPEN, Complete Course & Book Sales COMING_SOON)');

  // 2. Test Batch LIVE vs Complete Course & Upgrade BLOCKED
  const tbOrder = await retryFetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: custAuth.uid, packageId: 'test_mts', courseType: 'test_batch', exams: ['MTS'] }),
  });
  assert.equal(tbOrder.status, 200, 'Test Batch order creation must remain OPEN');

  const ccOrder = await retryFetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: custAuth.uid, packageId: 'complete_mts', courseType: 'complete', exams: ['MTS'] }),
  });
  assert.equal(ccOrder.status, 403);
  const ccJson = await ccOrder.json();
  assert.equal(ccJson.code, 'COMPLETE_COURSE_COMING_SOON');

  const upgOrder = await retryFetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: custAuth.uid, packageId: 'complete_mts', courseType: 'complete', exams: ['MTS'], isUpgrade: true }),
  });
  assert.equal(upgOrder.status, 403);

  const upgQuote = await retryFetch(`${baseUrl}/api/payment/upgrade-quote`, {
    method: 'POST',
    headers: custHeaders,
    body: JSON.stringify({ targetPackageId: 'complete_mts' }),
  });
  const upgQuoteJson = await upgQuote.json();
  assert.equal(upgQuoteJson.eligible, false);
  assert.equal(upgQuoteJson.reasonCode, 'COMPLETE_COURSE_COMING_SOON');
  console.log('PASS | 2. Test Batch OPEN (200), Complete Course & Upgrade blocked server-side (403 COMPLETE_COURSE_COMING_SOON)');

  // 3. Printed Book Sales BLOCKED while COMING_SOON
  const bookCheckout = await retryFetch(`${baseUrl}/api/bookstore/checkout`, {
    method: 'POST',
    headers: custHeaders,
    body: JSON.stringify({
      mode: 'create_order',
      items: [{ bookId: 'any', quantity: 1 }],
      deliveryAddress: { name: 'QA', mobile: '9876543210', houseDetails: '1', street: 'A', localityOrTown: 'B', district: 'C', state: 'TN', pinCode: '600001' },
    }),
  });
  assert.equal(bookCheckout.status, 403);
  const bookCheckoutJson = await bookCheckout.json();
  assert.equal(bookCheckoutJson.code, 'BOOK_SALES_COMING_SOON');
  console.log('PASS | 3. Printed Book Sales blocked server-side while COMING_SOON (403 BOOK_SALES_COMING_SOON)');

  // 4. Admin Launch Controls RBAC + Audit Log + Restore Defaults
  const nonAdminPost = await retryFetch(`${baseUrl}/api/launch-controls`, {
    method: 'POST',
    headers: custHeaders,
    body: JSON.stringify({ testBatch: lcJson.controls.testBatch }),
  });
  assert.equal(nonAdminPost.status, 403);

  const adminToggle = await retryFetch(`${baseUrl}/api/launch-controls`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      ...lcJson.controls,
      completeCourse: { ...lcJson.controls.completeCourse, MTS: 'OPEN' },
      reason: 'Staging QA temporary toggle test',
    }),
  });
  assert.equal(adminToggle.status, 200);

  // Restore back to COMING_SOON
  const restoreRes = await retryFetch(`${baseUrl}/api/launch-controls`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      ...lcJson.controls,
      completeCourse: { MTS: 'COMING_SOON', POSTMAN: 'COMING_SOON', PA: 'COMING_SOON' },
      reason: 'Staging QA restore owner-approved defaults',
    }),
  });
  assert.equal(restoreRes.status, 200);

  const auditRes = await retryFetch(`${baseUrl}/api/launch-controls?audit=1`, { headers: adminHeaders });
  const auditJson = await auditRes.json();
  assert.ok(Array.isArray(auditJson.auditLogs) && auditJson.auditLogs.length >= 2);
  console.log('PASS | 4. Admin RBAC (403), live toggle, audit log recorded, & defaults restored');
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
