/**
 * LIVE CLOUD STAGING VERIFICATION: 9-BOOK INDIVIDUAL INTEREST REGISTRATION (/book-request)
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';

const SYNTH_MOBILE = `9899${String(Date.now()).slice(-6)}`;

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
    // 1. Require response for every book inside selected examination
    const partialRes = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Synthetic Candidate',
        mobile: SYNTH_MOBILE,
        selectedExams: ['MTS'],
        bookResponses: { MTS_PART_A: 'Tamil', MTS_PART_B: 'English' }, // missing MTS_PYQ
        consent: true,
      }),
    });
    assert.equal(partialRes.status, 400, 'Missing response for MTS_PYQ must be rejected');
    console.log('PASS | 1. Unanswered book inside selected exam rejected (400)');

    // 2. Submit MTS with per-book choices (Tamil, NOT_INTERESTED, English)
    const reg1 = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Synthetic Candidate',
        mobile: SYNTH_MOBILE,
        selectedExams: ['MTS'],
        bookResponses: {
          MTS_PART_A: 'Tamil',
          MTS_PART_B: 'NOT_INTERESTED',
          MTS_PYQ: 'English',
        },
        consent: true,
      }),
    });
    const reg1Json = await reg1.json();
    assert.equal(reg1.status, 200);
    assert.equal(reg1Json.isExistingCustomer, false);
    assert.equal(reg1Json.bookResponses.MTS_PART_B, 'NOT_INTERESTED');
    assert.equal(reg1Json.bookResponses.PA_PART_A, undefined, 'Unselected exam must remain unanswered');

    // 3. Same mobile (+91) adds POSTMAN books while preserving MTS choices
    const reg2 = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Synthetic Candidate',
        mobile: `+91 ${SYNTH_MOBILE}`,
        selectedExams: ['POSTMAN'],
        bookResponses: {
          POSTMAN_PART_A: 'Hindi',
          POSTMAN_PART_B: 'Tamil',
          POSTMAN_PYQ: 'NOT_INTERESTED',
        },
        consent: true,
      }),
    });
    const reg2Json = await reg2.json();
    assert.equal(reg2.status, 200);
    assert.equal(reg2Json.isExistingCustomer, true);
    assert.equal(reg2Json.bookResponses.MTS_PART_A, 'Tamil');
    assert.equal(reg2Json.bookResponses.POSTMAN_PART_A, 'Hindi');
    console.log('PASS | 2-3. Per-book independent languages, NOT_INTERESTED vs unanswered, & mobile merge');

    // 4. Admin 9-book demand matrix & CSV exports
    const nonAdmin = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, {
      headers: { Authorization: `Bearer ${custAuth.idToken}` },
    });
    assert.equal(nonAdmin.status, 403);

    const admRes = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, { headers: adminHeaders });
    assert.equal(admRes.status, 200);
    const admJson = await admRes.json();
    assert.equal(admJson.demandMatrix.length, 9, 'Demand matrix must contain all 9 planned books');
    const mtsPartB = admJson.demandMatrix.find((d) => d.key === 'MTS_PART_B');
    assert.ok(mtsPartB.notInterested >= 1);
    assert.equal(mtsPartB.totalInterested, mtsPartB.english + mtsPartB.tamil + mtsPartB.hindi);

    const demandCsv = await retryFetch(`${baseUrl}/api/bookstore/admin/interest?format=demand_csv`, { headers: adminHeaders });
    assert.equal(demandCsv.status, 200);
    const csvHeader = (await demandCsv.text()).split(/\r?\n/)[0];
    assert.equal(csvHeader, 'Examination,Book Type,English,Tamil,Hindi,Not Interested,Total Interested');
    console.log('PASS | 4. Admin 9-book demand matrix & CSV header verified (Not Interested excluded from Total)');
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
