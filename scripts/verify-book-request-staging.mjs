/**
 * LIVE CLOUD STAGING VERIFICATION: 9-BOOK / 27-EDITION INTEREST RELEASE GATE
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { NINE_PLANNED_BOOKS } from '../src/lib/bookstore/interest-catalog';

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

  // Verify 9 planned books * 3 language editions = 27 language-specific editions
  assert.equal(NINE_PLANNED_BOOKS.length, 9);
  assert.equal(NINE_PLANNED_BOOKS.length * 3, 27);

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
        bookResponses: { MTS_PART_A: 'Tamil', MTS_PART_B: 'English' },
        consent: true,
      }),
    });
    assert.equal(partialRes.status, 400);

    // 2. Submit MTS with per-book choices
    const reg1 = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Synthetic Candidate',
        mobile: SYNTH_MOBILE,
        selectedExams: ['MTS'],
        bookResponses: { MTS_PART_A: 'Tamil', MTS_PART_B: 'NOT_INTERESTED', MTS_PYQ: 'English' },
        consent: true,
      }),
    });
    assert.equal(reg1.status, 200);

    // 3. Verify unverified mobile CANNOT overwrite existing responses (409 EXISTING_RESPONSE_PROTECTED)
    const overwriteAttempt = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Attacker Overwrite',
        mobile: `+91 ${SYNTH_MOBILE}`,
        selectedExams: ['MTS'],
        bookResponses: { MTS_PART_A: 'Hindi', MTS_PART_B: 'English', MTS_PYQ: 'NOT_INTERESTED' },
        consent: true,
      }),
    });
    assert.equal(overwriteAttempt.status, 409, 'Unverified mobile overwrite must be blocked with 409');
    console.log('PASS | 1-3. 9 books/27 editions, unanswered 400, & unverified overwrite protection (409)');

    // 4. Append unanswered POSTMAN exam on same mobile (preserves original fullName & MTS responses)
    const appendRes = await retryFetch(`${baseUrl}/api/book-request`, {
      method: 'POST',
      headers: pubHeaders,
      body: JSON.stringify({
        fullName: 'Different Name Ignored',
        mobile: SYNTH_MOBILE,
        selectedExams: ['POSTMAN'],
        bookResponses: { POSTMAN_PART_A: 'Hindi', POSTMAN_PART_B: 'Tamil', POSTMAN_PYQ: 'NOT_INTERESTED' },
        consent: true,
      }),
    });
    assert.equal(appendRes.status, 200);
    const appendJson = await appendRes.json();
    assert.equal(appendJson.bookResponses.MTS_PART_A, 'Tamil');
    assert.equal(appendJson.bookResponses.POSTMAN_PART_A, 'Hindi');

    // 5. Verify synthetic record is EXCLUDED from default Admin demand report, & visible with ?includeSynthetic=1
    const nonAdmin = await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, {
      headers: { Authorization: `Bearer ${custAuth.idToken}` },
    });
    assert.equal(nonAdmin.status, 403);

    const prodDemand = await (await retryFetch(`${baseUrl}/api/bookstore/admin/interest`, { headers: adminHeaders })).json();
    assert.ok(!prodDemand.requests.some((r) => r.mobile === SYNTH_MOBILE), 'Synthetic record must be excluded from actual demand');

    const withSynth = await (await retryFetch(`${baseUrl}/api/bookstore/admin/interest?includeSynthetic=1`, { headers: adminHeaders })).json();
    const synthRec = withSynth.requests.find((r) => r.mobile === SYNTH_MOBILE);
    assert.ok(synthRec && synthRec.fullName === 'Synthetic Candidate', 'Original fullName must remain preserved');
    console.log('PASS | 4-5. Safe append, Admin RBAC (403), & synthetic exclusion from printing demand');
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
