/**
 * PHASE 6 — SEED 70 VERIFIED TRILINGUAL PILOT QUESTIONS TO STAGING,
 * VERIFY STUDENT EN / TA / HI LANGUAGE SWITCHING AT 360x800,
 * AND GENERATE TRILINGUAL_PILOT_VISUAL_REVIEW.pdf
 */

import fs from 'fs';
import path from 'path';
import { execSync, spawn } from 'child_process';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SHOT_DIR = path.join(DOCS_DIR, 'trilingual-pilot-screenshots');
const PDF_OUT = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_VISUAL_REVIEW.pdf');
const RESULTS_PATH = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_RESULTS.json');

fs.mkdirSync(SHOT_DIR, { recursive: true });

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
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsVal(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function patchDoc(token, col, id, data) {
  const url = `https://firestore.googleapis.com/v1/projects/anjalkaran-staging/databases/(default)/documents/${col}/${encodeURIComponent(id)}`;
  const fields = {};
  for (const [k, v] of Object.entries(data)) if (v !== undefined) fields[k] = toFsVal(v);
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Connection: 'close' },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`Patch failed ${col}/${id}: ${res.status}`);
}

async function waitForServer(url, timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not start at ${url}`);
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const pilotData = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));
  const items = pilotData.items || [];

  // 1. Seed 70 verified trilingual pilot records into anjalkaran-staging/trilingualPilot
  for (let i = 0; i < items.length; i += 20) {
    const chunk = items.slice(i, i + 20);
    await Promise.all(
      chunk.map((q) =>
        patchDoc(token, 'trilingualPilot', String(q.id), {
          ...q,
          status: 'DRAFT',
          productionPublished: false,
        })
      )
    );
  }
  console.log(`Seeded ${items.length} trilingualPilot docs to anjalkaran-staging.`);

  // 2. Seed staging demo quiz in generatedQuizzes/pilot-trilingual-demo with 3 diverse subjects
  const statQ = items.find((q) => q.pilotDomain === 'Statutory Provisions');
  const posbQ = items.find((q) => q.pilotDomain === 'POSB');
  const arithQ = items.find((q) => q.pilotDomain === 'Arithmetic');
  const demoQs = [statQ, posbQ, arithQ].filter(Boolean).map((q) => ({
    questionId: q.id,
    topic: q.pilotDomain,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer,
    solution: q.explanation || q.translations?.ta?.solution || '',
    translations: q.translations,
  }));

  await patchDoc(token, 'generatedQuizzes', 'pilot-trilingual-demo', {
    topic: { id: 'pilot-trilingual-demo', title: 'Trilingual Pilot — Multi-Subject Practice' },
    language: 'English',
    isMockTest: false,
    mcqs: demoQs,
    createdAt: new Date().toISOString(),
  });
  console.log(`Seeded generatedQuizzes/pilot-trilingual-demo (${demoQs.length} subjects).`);

  // 3. Start local Next.js dev server configured strictly for anjalkaran-staging
  const sdkCfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));
  const stagingEnv = {
    ...process.env,
    NEXT_PUBLIC_FIREBASE_API_KEY: sdkCfg.apiKey,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: sdkCfg.authDomain,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: sdkCfg.projectId,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: sdkCfg.storageBucket,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: sdkCfg.messagingSenderId,
    NEXT_PUBLIC_FIREBASE_APP_ID: sdkCfg.appId,
  };
  const server = spawn('npx', ['next', 'dev', '-p', '3100'], {
    shell: true,
    stdio: 'ignore',
    env: stagingEnv,
  });

  const shots = [];
  let browser;
  try {
    await waitForServer('http://localhost:3100/auth/login', 45000);
    const access = loadAccess();
    const email = access.STAGING_PRO_EMAIL || access.STAGING_ADMIN_EMAIL;
    const pass = access.STAGING_TEST_ACCOUNT_PASS;
    browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await context.newPage();

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('http://localhost:3100/auth/login', { waitUntil: 'load', timeout: 60000 });
    await page.locator('input[name="email"], input[type="email"]').first().fill(email);
    await page.locator('input[name="password"], input[type="password"]').first().fill(pass);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
    await page.waitForTimeout(800);

    await page.goto('http://localhost:3100/quiz/pilot-trilingual-demo', { waitUntil: 'load', timeout: 60000 });
    await page.getByRole('group', { name: 'Question Language' }).waitFor({ state: 'visible', timeout: 45000 });

    const subjects = [
      { idx: 0, label: 'Statutory Provisions', selectOption: true },
      { idx: 1, label: 'POSB & Small Savings', selectOption: false },
      { idx: 2, label: 'Basic Arithmetic', selectOption: false },
    ];

    for (const s of subjects) {
      if (s.selectOption) {
        await page.locator('#option-0').click();
        await page.waitForTimeout(300);
      }

      for (const lang of [
        { btn: 'EN', name: 'English' },
        { btn: 'தமிழ்', name: 'Tamil' },
        { btn: 'हिंदी', name: 'Hindi' },
      ]) {
        await page.getByRole('group', { name: 'Question Language' }).getByRole('button', { name: lang.btn }).click();
        await page.waitForTimeout(350);

        const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
        const checked = s.selectOption ? await page.locator('#option-0').getAttribute('data-state') : 'n/a';
        const fname = `0${s.idx + 1}_${s.label.toLowerCase().replace(/[^a-z]+/g, '_')}_${lang.name.toLowerCase()}.png`;
        const fpath = path.join(SHOT_DIR, fname);
        await page.screenshot({ path: fpath, fullPage: true });
        shots.push({ subject: s.label, lang: lang.name, fname, fpath, overflow, selectedPreserved: checked });
        console.log(`Captured ${fname} | overflow=${overflow}px | optionState=${checked}`);
      }

      if (s.idx < subjects.length - 1) {
        if (!s.selectOption) {
          await page.locator('#option-0').click();
          await page.waitForTimeout(200);
        }
        await page.getByRole('button', { name: 'Next' }).click();
        await page.waitForTimeout(400);
      }
    }

    // 4. Generate TRILINGUAL_PILOT_VISUAL_REVIEW.pdf
    const htmlCards = shots
      .map((sh) => {
        const b64 = fs.readFileSync(sh.fpath).toString('base64');
        return `<div style="page-break-after:always;padding:24px;font-family:sans-serif;">
          <h2 style="margin:0 0 6px;color:#0F172A;">${sh.subject} — ${sh.lang} (360 × 800 Mobile)</h2>
          <p style="margin:0 0 14px;color:#475569;font-size:13px;">Horizontal Overflow: <strong>${sh.overflow}px</strong> • Selected Answer Preserved: <strong>${sh.selectedPreserved}</strong> • Page Errors: <strong>${pageErrors.length}</strong></p>
          <img src="data:image/png;base64,${b64}" style="width:360px;border:1px solid #cbd5e1;border-radius:12px;" />
        </div>`;
      })
      .join('\n');

    const pdfPage = await context.newPage();
    await pdfPage.setContent(`<html><body>${htmlCards}</body></html>`, { waitUntil: 'load' });
    await pdfPage.pdf({ path: PDF_OUT, format: 'A4', printBackground: true });
    console.log(`Generated ${PDF_OUT} (${shots.length} pages) | pageErrors=${pageErrors.length}`);
  } finally {
    if (browser) await browser.close();
    try {
      execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: 'ignore' });
    } catch {}
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Visual pilot failed:', err);
    process.exit(1);
  });
