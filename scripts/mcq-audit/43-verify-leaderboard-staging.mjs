/**
 * LIVE CLOUD STAGING LEADERBOARD, PRIVACY & ANTI-MANIPULATION VERIFICATION (web:v20)
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const STAGING_PROJECT = 'anjalkaran-staging';
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

function toFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) fields[k] = toFsVal(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function retryFetch(url, opts = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await fetch(url, opts);
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function fsPatch(token, col, id, obj) {
  const res = await retryFetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFsVal(obj).mapValue.fields }),
      signal: AbortSignal.timeout(30_000),
    }
  );
  if (!res.ok) throw new Error(`PATCH ${col}/${id} failed: ${res.status}`);
}

async function fsDel(token, col, id) {
  await retryFetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
  ).catch(() => {});
}

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));

  const signInRes = await retryFetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(sdk.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cfg.STAGING_FREE_EMAIL || 'mts.free@staging.anjalkaran.local', password: cfg.STAGING_TEST_ACCOUNT_PASS, returnSecureToken: true }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!signInRes.ok) throw new Error(`Student signIn failed: ${signInRes.status}`);
  const authData = await signInRes.json();
  const uid = authData.localId;
  const idToken = authData.idToken;
  const gcloudToken = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();

  const results = [];
  const openTestId = `qa_open_${Date.now()}`;
  const closedTestId = `qa_closed_${Date.now()}`;
  const h1Id = `qa_hist1_${Date.now()}`;
  const h2Id = `qa_hist2_${Date.now()}`;

  try {
    // 1. Exam-specific endpoints + IP hold
    for (const [exam, period] of [['MTS', 'weekly'], ['POSTMAN', 'monthly'], ['PA', 'all_time']]) {
      const res = await retryFetch(`${baseUrl}/api/leaderboard?exam=${exam}&period=${period}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = await res.json();
      const hasPii = JSON.stringify(json.entries || []).match(/email|phone|employeeId|amountInr/i);
      results.push({
        test: `leaderboard_${exam}_${period}`,
        status: res.status,
        examCategory: json?.examCategory,
        noPii: !hasPii,
        pass: res.status === 200 && json?.examCategory === exam && !hasPii,
      });
    }

    const ipRes = await retryFetch(`${baseUrl}/api/leaderboard?exam=IP`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const ipJson = await ipRes.json();
    results.push({ test: 'leaderboard_ip_hold_400', status: ipRes.status, code: ipJson?.code, pass: ipRes.status === 400 && ipJson?.code === 'IP_RANKING_HOLD' });

    // 2. Privacy preference & PII alias guard
    const piiAlias = await retryFetch(`${baseUrl}/api/leaderboard/preferences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ rankingOptOut: false, publicDisplayName: 'leak@example.com' }),
    });
    results.push({ test: 'reject_pii_in_alias_400', status: piiAlias.status, pass: piiAlias.status === 400 });

    const prefOk = await retryFetch(`${baseUrl}/api/leaderboard/preferences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ rankingOptOut: true, publicDisplayName: 'PostalStar' }),
    });
    results.push({ test: 'save_privacy_opt_out_200', status: prefOk.status, pass: prefOk.status === 200 });

    // Restore optOut=false
    await retryFetch(`${baseUrl}/api/leaderboard/preferences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ rankingOptOut: false, publicDisplayName: '' }),
    });

    // 3. Premature closure guard & first-attempt-only competitive test ranking
    await fsPatch(gcloudToken, 'live_tests', openTestId, {
      title: 'QA Open Test',
      endTime: new Date(Date.now() + 3600_000).toISOString(),
      resultsPublished: false,
    });
    const openRes = await retryFetch(`${baseUrl}/api/leaderboard/test?testId=${openTestId}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const openJson = await openRes.json();
    results.push({
      test: 'reject_premature_test_ranking',
      published: openJson?.published,
      reasonCode: openJson?.reasonCode,
      pass: openRes.status === 200 && openJson?.published === false && openJson?.reasonCode === 'RESULTS_PENDING_TEST_CLOSURE',
    });

    await fsPatch(gcloudToken, 'live_tests', closedTestId, {
      title: 'QA Closed Test',
      endTime: new Date(Date.now() - 3600_000).toISOString(),
      resultsPublished: true,
    });
    const t0 = new Date(Date.now() - 1800_000).toISOString();
    const t1 = new Date(Date.now() - 900_000).toISOString();
    await fsPatch(gcloudToken, 'mcqHistory', h1Id, {
      userId: uid,
      examCategory: 'MTS',
      liveTestId: closedTestId,
      score: 14,
      correctCount: 14,
      wrongCount: 6,
      totalQuestions: 20,
      durationInSeconds: 500,
      takenAt: t0,
      scoredServerSide: true,
    });
    await fsPatch(gcloudToken, 'mcqHistory', h2Id, {
      userId: uid,
      examCategory: 'MTS',
      liveTestId: closedTestId,
      score: 20,
      correctCount: 20,
      wrongCount: 0,
      totalQuestions: 20,
      durationInSeconds: 200,
      takenAt: t1,
      scoredServerSide: true,
    });
    const closedRes = await retryFetch(`${baseUrl}/api/leaderboard/test?testId=${closedTestId}&exam=MTS`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const closedJson = await closedRes.json();
    results.push({
      test: 'competitive_test_first_attempt_only',
      published: closedJson?.published,
      firstScore: closedJson?.entries?.[0]?.score,
      pass: closedRes.status === 200 && closedJson?.published === true && closedJson?.entries?.[0]?.score === 14,
    });
  } finally {
    await Promise.all([
      fsDel(gcloudToken, 'live_tests', openTestId),
      fsDel(gcloudToken, 'live_tests', closedTestId),
      fsDel(gcloudToken, 'mcqHistory', h1Id),
      fsDel(gcloudToken, 'mcqHistory', h2Id),
    ]);
  }

  fs.writeFileSync(path.join(SCRATCH_DIR, 'step5-leaderboard-staging.json'), JSON.stringify({ verifiedAt: new Date().toISOString(), results }, null, 2));
  console.log('\n=== STEP 5 LIVE LEADERBOARD STAGING QA ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} | ${r.test} | ${JSON.stringify(r)}`);
  }
  if (!results.every((r) => r.pass)) process.exit(1);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
