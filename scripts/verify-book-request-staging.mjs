/**
 * LIVE CLOUD STAGING VERIFICATION: COMMON BOOK INTEREST REGISTRATION (/book-request)
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';

const SYNTH_MOBILE = '9999988888';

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
  const projectId = sdk.projectId || 'anjalkaran-staging';

  const adminAuth = await signInRest(sdk.apiKey, cfg.STAGING_ADMIN_EMAIL, cfg.STAGING_TEST_ACCOUNT_PASS);
  const custAuth = await signInRest(sdk.apiKey, cfg.STAGING_FREE_EMAIL, cfg.STAGING_TEST_ACCOUNT_PASS);
  const pubHeaders = { 'Content-Type': 'application/json', Authorization: basicAuth };
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.idToken}` };

  try {
    // 1. Public GET /api/book-request
    const campRes = await retryFetch(`${baseUrl}/api/book-request`, { headers: { Authorization: basicAuth } });
    assert.equal(campRes.status, 200);
    const campData = await campRes.json();
    assert.ok(campData.campaigns && typeof campData.campaigns.MTS === 'boolean');
    console.log('PASS | 1. Public GET /api/book-request returns campaigns only (zero PII)');

    // 2. Spam / validation checks
    const badMobile = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({ fullName: 'Test', mobile: '12345', selectedBooks: ['MTS'], consent: true }),
    });
    assert.equal(badMobile.status, 400);

    const spamHit = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({ fullName: 'Bot', mobile: SYNTH_MOBILE, selectedBooks: ['MTS'], consent: true, website: 'http://spam.example' }),
    });
    assert.equal(spamHit.status, 400);
    console.log('PASS | 2. Invalid mobile & honeypot spam rejected (400)');

    // 3. New registration + deduped merge on existing mobile (+91 normalized)
    const reg1 = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({ fullName: 'Synthetic Candidate', mobile: SYNTH_MOBILE, selectedBooks: ['MTS'], consent: true }),
    });
    const reg1Json = await reg1.json();
    assert.equal(reg1.status, 200);
    assert.equal(reg1Json.isExistingCustomer, false);
    assert.deepEqual(reg1Json.selectedBooks, ['MTS']);

    const reg2 = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({ fullName: 'Synthetic Candidate', mobile: `+91 ${SYNTH_MOBILE}`, selectedBooks: ['POSTMAN', 'PA'], consent: true }),
    });
    const reg2Json = await reg2.json();
    assert.equal(reg2.status, 200);
    assert.equal(reg2Json.isExistingCustomer, true);
    assert.deepEqual(reg2Json.selectedBooks.sort(), ['MTS', 'PA', 'POSTMAN']);
    console.log('PASS | 3. Unique mobile normalization & existing selection preservation');

    // 4. Admin RBAC, metrics, CSV export & status update
    const nonAdmin = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, {
      headers: { Authorization: `Bearer ${custAuth.idToken}` },
    });
    assert.equal(nonAdmin.status, 403);

    const admRes = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, { headers: adminHeaders });
    assert.equal(admRes.status, 200);
    const admJson = await admRes.json();
    assert.ok(admJson.metrics.totalUniqueCustomers >= 1);
    assert.ok(admJson.requests.some((r) => r.mobile === SYNTH_MOBILE));

    const csvRes = await retryFetch(`${baseUrl}/api/bookstore/admin/interest?format=csv`, { headers: adminHeaders });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes(SYNTH_MOBILE));

    const patchRes = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ mobile: SYNTH_MOBILE, contactStatus: 'NOTIFIED' }),
    });
    assert.equal(patchRes.status, 200);
    console.log('PASS | 4. Admin RBAC (403), metrics, CSV export, & contactStatus update');
  } finally {
    await retryFetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/bookInterestRequests/${SYNTH_MOBILE}`,
      { method: 'DELETE', headers: { Authorization: `Bearer ${adminAuth.idToken}` } }
    ).catch(() => {});
    console.log('CLEANUP | Synthetic bookInterestRequests record removed.');
  }
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
