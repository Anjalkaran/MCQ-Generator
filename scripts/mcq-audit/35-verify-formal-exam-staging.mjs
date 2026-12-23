/**
 * STEP 3: LIVE FORMAL EXAMINATION VERIFICATION ON DEPLOYED CLOUD STAGING
 *
 * Tests BOTH formal examination pipelines against https://anjalkaran-staging.web.app:
 *  1. /api/reasoning/exam-paper & /api/reasoning/exam-score
 *  2. /api/exam/start & /api/exam/submit (using corrected liveTestBank questions)
 * Verifies: 401 unauth, pre-submission answer secrecy, server-side scoring,
 * corrected answer keys, attempt ownership/409 replay protection, TA/HI alignment, cleanup.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const STAGING_PROJECT = 'anjalkaran-staging';
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

function loadAccess() {
  const map = {};
  for (const line of fs.readFileSync(path.join(process.cwd(), '.staging-cloud-access.local'), 'utf8').split(/\r?\n/)) {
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

async function main() {
  const cfg = loadAccess();
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));
  const apiKey = sdk.apiKey;

  // 1. Sign in via Firebase Auth REST API (never log credentials/tokens)
  const signInRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@anjalkaran.com', password: cfg.STAGING_TEST_ACCOUNT_PASS, returnSecureToken: true }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!signInRes.ok) throw new Error(`Firebase Auth signIn failed: ${signInRes.status}`);
  const authData = await signInRes.json();
  const idToken = authData.idToken;
  const uid = authData.localId;

  const gcloudToken = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const report = { verifiedAt: new Date().toISOString(), baseUrl, checks: [] };

  const callApi = async (route, body, useBearer = true, method = 'POST') => {
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        Authorization: useBearer ? `Bearer ${idToken}` : basicAuth,
      },
      ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(60_000),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text: text.slice(0, 200) };
  };

  // A. Test Reasoning Formal Exam (/api/reasoning/exam-paper & /api/reasoning/exam-score)
  const rUnauth = await callApi('/api/reasoning/exam-paper?count=5', null, false, 'GET');
  report.checks.push({ name: 'reasoning_unauth_401', status: rUnauth.status, pass: rUnauth.status === 401 });

  const rStart = await callApi('/api/reasoning/exam-paper?count=5&topic=ALL', null, true, 'GET');
  const rItems = rStart.json?.questions || rStart.json?.items || [];
  const rLeaked = JSON.stringify(rItems).includes('correctOption') || JSON.stringify(rItems).includes('solutionCell') || JSON.stringify(rItems).includes('stepDeg');
  const rHasTrilingual = rItems.length > 0 && Boolean(rItems[0]?.stem?.ta || rItems[0]?.question_ta || rItems[0]?.translations?.ta) && Boolean(rItems[0]?.stem?.hi || rItems[0]?.question_hi || rItems[0]?.translations?.hi);
  report.checks.push({
    name: 'reasoning_exam_paper_200',
    status: rStart.status,
    itemCount: rItems.length,
    answerLeaked: rLeaked,
    hasTrilingual: rHasTrilingual,
    pass: rStart.status === 200 && rItems.length === 5 && !rLeaked,
  });

  if (rStart.json?.attemptId) {
    const ans = {};
    for (const it of rItems) ans[it.id] = 'A';
    const rScore = await callApi('/api/reasoning/exam-score', { attemptId: rStart.json.attemptId, answers: ans }, true);
    const rReplay = await callApi('/api/reasoning/exam-score', { attemptId: rStart.json.attemptId, answers: ans }, true);
    report.checks.push({
      name: 'reasoning_exam_score_200',
      status: rScore.status,
      scorePresent: typeof rScore.json?.score === 'number' || typeof rScore.json?.correctCount === 'number',
      pass: rScore.status === 200,
    });
    report.checks.push({
      name: 'reasoning_duplicate_409',
      status: rReplay.status,
      pass: rReplay.status === 409,
    });
  }

  // B. Test Formal Mock Exam (/api/exam/start & /api/exam/submit) with corrected liveTestBank questions
  const testQuizId = `qa-formal-verify-${Date.now()}`;
  const quizPayload = {
    title: 'QA Formal Exam Verification (Corrected liveTestBank)',
    isMockTest: true,
    requiresPro: false,
    timeLimit: 900,
    maxAttempts: 1,
    negativeMarkingPerWrong: 0,
    mcqs: [
      {
        question: 'Maximum insurance value for a domestic accountable item is?',
        options: ['₹20,000', '₹50,000', '₹1,00,000', '₹2,00,000'],
        correctAnswer: '₹1,00,000',
        explanation: 'Post Office Regulations, 2024, Reg. 28.',
      },
      {
        question: 'The maximum deposit limit in a single MIS account is:',
        options: ['Rs.3 lakh', 'Rs.4.5 lakh', 'Rs.6 lakh', 'Rs.9 lakh'],
        correctAnswer: 'Rs.9 lakh',
        explanation: 'DoP SB Order / MoF Notification w.e.f. 01.04.2023.',
      },
    ],
  };

  const seedRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/generatedQuizzes/${testQuizId}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${gcloudToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFsVal(quizPayload).mapValue.fields }),
      signal: AbortSignal.timeout(30_000),
    }
  );
  if (!seedRes.ok) throw new Error(`Seed test quiz failed: ${seedRes.status}`);

  try {
    const fUnauth = await callApi('/api/exam/start', { quizId: testQuizId }, false);
    report.checks.push({ name: 'formal_exam_unauth_401', status: fUnauth.status, pass: fUnauth.status === 401 });

    const fStart = await callApi('/api/exam/start', { quizId: testQuizId }, true);
    const fMcqs = fStart.json?.questions || fStart.json?.mcqs || [];
    const fLeaked = JSON.stringify(fMcqs).includes('correctAnswer') || JSON.stringify(fMcqs).includes('Post Office Regulations, 2024');
    report.checks.push({
      name: 'formal_exam_start_200',
      status: fStart.status,
      mcqCount: fMcqs.length,
      answerLeaked: fLeaked,
      pass: fStart.status === 200 && fMcqs.length === 2 && !fLeaked,
    });

    const fSubmit = await callApi(
      '/api/exam/submit',
      {
        quizId: testQuizId,
        attemptId: fStart.json?.attemptId || `${uid}_${testQuizId}`,
        selectedAnswers: { '0': '₹1,00,000', '1': 'Rs.9 lakh' },
      },
      true
    );
    const fReplay = await callApi(
      '/api/exam/submit',
      {
        quizId: testQuizId,
        attemptId: fStart.json?.attemptId || `${uid}_${testQuizId}`,
        selectedAnswers: { '0': '₹1,00,000', '1': 'Rs.9 lakh' },
      },
      true
    );
    report.checks.push({
      name: 'formal_exam_submit_200',
      status: fSubmit.status,
      correctCount: fSubmit.json?.correctCount ?? fSubmit.json?.score,
      pass: fSubmit.status === 200 && (fSubmit.json?.correctCount === 2 || fSubmit.json?.score === 2),
    });
    report.checks.push({
      name: 'formal_exam_duplicate_409',
      status: fReplay.status,
      pass: fReplay.status === 409,
    });
  } finally {
    // Clean up temporary test docs
    const del = (col, id) =>
      fetch(`https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${gcloudToken}` },
      }).catch(() => {});
    await Promise.all([
      del('generatedQuizzes', testQuizId),
      del('examAttempts', `${uid}_${testQuizId}`),
      del('examHistory', `hist_${uid}_${testQuizId}`),
    ]);
  }

  fs.writeFileSync(path.join(SCRATCH_DIR, 'step3-formal-exam-qa.json'), JSON.stringify(report, null, 2));
  console.log('\n=== STEP 3 FORMAL EXAM STAGING QA ===');
  for (const c of report.checks) {
    console.log(`${c.pass ? 'PASS' : 'FAIL'} | ${c.name} | ${JSON.stringify(c)}`);
  }
  const allPass = report.checks.every((c) => c.pass);
  if (!allPass) process.exit(1);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
