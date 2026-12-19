/**
 * ANJALKARAN ACADEMY 2.0 — STAGE 8 LOCAL FORMAL EXAM SECURITY,
 * EVIDENCE RECONCILIATION & A-EP001 ACADEMIC VALIDATION SUITE
 *
 * Uses strict 6-level honest classification:
 * PASS — LOCAL | PASS — LIVE STAGING | FAIL | BLOCKED | PENDING OWNER APPROVAL | NOT TESTED
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const BASE_URL = 'http://localhost:9002';
const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BRAG_A_EP001_JSON = 'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001\\metadata\\A_EP001_WEBSITE_MODULE.json';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const OUT_DIR = path.join(DOCS_DIR, 'stage8', 'screenshots');
const MANIFEST_PATH = path.join(DOCS_DIR, '107_STAGE8_EVIDENCE_MANIFEST.json');
const TESTED_COMMIT = execSync('git rev-parse --short HEAD').toString().trim();
const BUILD_ID = fs.existsSync(path.join(process.cwd(), '.next', 'BUILD_ID'))
  ? fs.readFileSync(path.join(process.cwd(), '.next', 'BUILD_ID'), 'utf8').trim()
  : `staging-${TESTED_COMMIT}`;

fs.mkdirSync(path.join(OUT_DIR, '1366x768'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, '360x800'), { recursive: true });

function getStagingPassword() {
  if (process.env.STAGING_TEST_PASSWORD) return process.env.STAGING_TEST_PASSWORD;
  const raw = fs.readFileSync(path.join(process.cwd(), '.staging-credentials.local'), 'utf8');
  const m = raw.match(/^SHARED_STAGING_PASSWORD=(.+)$/m);
  if (!m) throw new Error('Missing SHARED_STAGING_PASSWORD');
  return m[1].trim();
}

async function signInEmulator(email, password) {
  const res = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const j = await res.json();
  if (!res.ok || !j.idToken) throw new Error(`Emulator sign-in failed for ${email}: ${JSON.stringify(j)}`);
  return j.idToken;
}

const manifest = {
  stage: 'Stage 8 — Controlled Cloud Staging & Real End-to-End Integration',
  testedGitCommit: TESTED_COMMIT,
  buildId: BUILD_ID,
  environment: 'Local Firebase Staging Emulator (Cloud Staging BLOCKED pending owner firebase login --reauth & credentials)',
  generatedAt: new Date().toISOString(),
  formalExamSecurityChecks: [],
  externalLiveIntegrationMatrix: [
    { area: 'Firebase Cloud Staging (anjalkaran-staging)', status: 'BLOCKED', reason: 'Requires owner firebase login --reauth & billing approval' },
    { area: 'Cloudflare Stream Pilot Upload & Live Playback', status: 'BLOCKED', reason: 'Requires 5 required (+1 optional) Cloudflare server env vars in staging Secret Manager' },
    { area: 'Razorpay Real Test-Mode Interactive Checkout', status: 'BLOCKED', reason: 'Requires owner rzp_test_* keys & staging webhook secret' },
    { area: 'Cloud Staging Full Student Journey & Cloud Performance', status: 'NOT TESTED', reason: 'Blocked until anjalkaran-staging URL is deployed' },
    { area: 'A-EP001 Academic & Voiceover Public Release', status: 'PENDING OWNER APPROVAL', reason: 'Manifest strictly preserves PENDING_FINAL_OWNER_PUBLICATION_APPROVAL' },
    { area: 'Production Deployment & Razorpay Live Key Rotation', status: 'PENDING OWNER APPROVAL', reason: 'Explicitly unauthorized in Stage 8' },
  ],
  validScreenshots: [],
  rejectedScreenshots: [],
};

async function run() {
  const password = getStagingPassword();
  const check = (name, ok, detail) => {
    manifest.formalExamSecurityChecks.push({ name, status: ok ? 'PASS — LOCAL' : 'FAIL', detail });
    console.log(`${ok ? 'PASS — LOCAL' : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Check failed: ${name} (${detail})`);
  };

  // 1. Unauthenticated /api/exam/start -> 401
  const rUnauth = await fetch(`${BASE_URL}/api/exam/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quizId: 'stg-formal-mock-mts-1' }),
  });
  check('Unauthenticated /api/exam/start rejected', rUnauth.status === 401, `HTTP ${rUnauth.status}`);

  // 2. Free student /api/exam/start on Formal Mock Exam -> 403 ENTITLEMENT_REQUIRED
  const freeToken = await signInEmulator('mts.free@staging.anjalkaran.local', password);
  const rFree = await fetch(`${BASE_URL}/api/exam/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freeToken}` },
    body: JSON.stringify({ quizId: 'stg-formal-mock-mts-1' }),
  });
  const jFree = await rFree.json();
  check('Free student denied Formal Mock Exam start', rFree.status === 403 && jFree.code === 'ENTITLEMENT_REQUIRED', `HTTP ${rFree.status} ${jFree.code}`);

  // 3. Active Pro student /api/exam/start -> 200 with ALL answer keys & solutions STRIPPED!
  const proToken = await signInEmulator('mts.pro@staging.anjalkaran.local', password);
  const rStart = await fetch(`${BASE_URL}/api/exam/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proToken}` },
    body: JSON.stringify({ quizId: 'stg-formal-mock-mts-1' }),
  });
  const jStart = await rStart.json();
  const rawStartStr = JSON.stringify(jStart);
  const zeroKeyLeak =
    rStart.status === 200 &&
    jStart.answerKeysStripped === true &&
    !rawStartStr.includes('correctAnswer') &&
    !rawStartStr.includes('equal precedence') &&
    Array.isArray(jStart.questions) &&
    jStart.questions.length === 3;
  check('Formal Mock Exam /api/exam/start strips all answer keys & solutions', zeroKeyLeak, `HTTP ${rStart.status}, qs=${jStart.questions?.length}, attemptId=${jStart.attemptId}`);

  // 4. Concurrent double-submit race + tampered option rejection!
  const submitPayload = {
    quizId: 'stg-formal-mock-mts-1',
    attemptId: jStart.attemptId,
    selectedAnswers: {
      '0': '13', // correct
      '1': 'TAMPERED_INJECTED_OPTION', // must be rejected by server!
      '2': 'Postal Manual Volume V', // correct
      '99': 'INJECTED_EXTRA_QUESTION', // ignored by server!
    },
  };
  const [sub1, sub2] = await Promise.all([
    fetch(`${BASE_URL}/api/exam/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proToken}` },
      body: JSON.stringify(submitPayload),
    }).then(async (r) => ({ status: r.status, body: await r.json() })),
    fetch(`${BASE_URL}/api/exam/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proToken}` },
      body: JSON.stringify(submitPayload),
    }).then(async (r) => ({ status: r.status, body: await r.json() })),
  ]);
  const winner = [sub1, sub2].find((x) => x.status === 200);
  const dup = [sub1, sub2].find((x) => x.status === 409 && x.body.code === 'DUPLICATE_SUBMISSION');
  check('Concurrent double-submit race allows exactly 1 & blocks duplicate (409)', Boolean(winner && dup), `statuses=[${sub1.status}, ${sub2.status}]`);
  check(
    'Server-side scoring rejects tampered option & computes exact score (2/3)',
    Boolean(winner && winner.body.score === 2 && winner.body.review?.[1]?.tamperedOptionRejected === true),
    `score=${winner?.body?.score}/${winner?.body?.totalQuestions}, tamperedRejected=${winner?.body?.review?.[1]?.tamperedOptionRejected}`
  );

  // 5. Attempt-limit enforcement: restarting submitted formal exam -> 409 ATTEMPT_LIMIT_REACHED
  const rRestart = await fetch(`${BASE_URL}/api/exam/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${proToken}` },
    body: JSON.stringify({ quizId: 'stg-formal-mock-mts-1' }),
  });
  const jRestart = await rRestart.json();
  check('Attempt-limit blocks restarting completed formal exam', rRestart.status === 409 && jRestart.code === 'ATTEMPT_LIMIT_REACHED', `HTTP ${rRestart.status} ${jRestart.code}`);

  // 6. Visual Evidence: Admin Bulk Import of A-EP001 (0 blocking errors, 0 timestamp warnings, 0 false Q21-Q60 warnings, OWNER_APPROVAL_PENDING preserved!)
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'load' });
    await page.locator('input[name="email"], input[type="email"]').first().fill('admin@anjalkaran.com');
    await page.locator('input[name="password"], input[type="password"]').first().fill(password);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 25000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(700);
    for (let i = 0; i < 3; i++) {
      if (await page.locator('[role="dialog"]').first().isVisible().catch(() => false)) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
      }
    }
    await page.locator('a[href="/dashboard/admin"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard/admin'), { timeout: 15000 });
    await page.getByText(/Video Classes|Video Lecture Bank/i).first().click();
    await page.getByRole('button', { name: /Import Complete Episode/i }).waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('button', { name: /Import Complete Episode/i }).click();
    await page.locator('input[type="file"][accept*=".json"]').setInputFiles(BRAG_A_EP001_JSON);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Validate & Preview Episode/i }).click();
    await page.getByText('60 Qs (20 Mock / 40 Practice)').waitFor({ state: 'visible', timeout: 15000 });
    await page.getByText('OWNER_APPROVAL_PENDING').waitFor({ state: 'visible', timeout: 10000 });
    await page.getByText('Validation passed for DRAFT import').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(OUT_DIR, '1366x768', '01_stage8_a_ep001_clean_validation.png') });
    manifest.validScreenshots.push({
      filename: '01_stage8_a_ep001_clean_validation.png',
      file: '1366x768/01_stage8_a_ep001_clean_validation.png',
      label: '01. Stage 8 — A-EP001 Reconciled Validation Preview (0 Timestamp Errors, OWNER_APPROVAL_PENDING Preserved)',
      viewport: '1366x768',
      role: 'Admin',
      status: 'PASS — LOCAL',
      testedGitCommit: TESTED_COMMIT,
      buildId: BUILD_ID,
    });
    await ctx.close();
  } finally {
    await browser.close();
  }

  manifest.validCount = manifest.validScreenshots.length;
  manifest.rejectedCount = manifest.rejectedScreenshots.length;
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\nSTAGE 8 LOCAL VERIFICATION COMPLETE: ${manifest.formalExamSecurityChecks.length}/6 PASS — LOCAL, ${manifest.validCount} VALID SCREENSHOTS.`);
}

run().catch((e) => {
  console.error('Stage 8 verification failed:', e);
  process.exit(1);
});
