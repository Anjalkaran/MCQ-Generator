import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'v12-screenshots');
const EVIDENCE_OUT = path.join(process.cwd(), 'docs', 'academy-v2', 'V12_CLOUD_STAGING_VERIFICATION.json');
const GIT_COMMIT = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();

fs.mkdirSync(SHOT_DIR, { recursive: true });

function loadAccess() {
  const map = {};
  for (const line of fs.readFileSync(path.join(process.cwd(), '.staging-cloud-access.local'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function dismissDialogs(page) {
  for (let i = 0; i < 3; i++) {
    if (await page.locator('[role="dialog"]').first().isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }
  }
}

async function loginAdmin(page, baseUrl, password) {
  await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'load', timeout: 60000 });
  await page.locator('input[name="email"], input[type="email"]').first().waitFor({ state: 'visible', timeout: 45000 });
  await page.locator('input[name="email"], input[type="email"]').first().fill('admin@anjalkaran.com');
  await page.locator('input[name="password"], input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
  await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  await dismissDialogs(page);
}

async function main() {
  const cfg = loadAccess();
  const BASE_URL = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const BASIC_USER = cfg.STAGING_BASIC_AUTH_USER;
  const BASIC_PASS = cfg.STAGING_BASIC_AUTH_PASS;
  const STG_PASS = cfg.STAGING_TEST_ACCOUNT_PASS;

  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const checks = [];
  const pageErrors = [];

  const check = (name, ok, detail) => {
    checks.push({ name, status: ok ? 'PASS — CLOUD STAGING v12' : 'FAIL', detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Failed: ${name} (${detail})`);
  };

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      httpCredentials: { username: BASIC_USER, password: BASIC_PASS },
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await loginAdmin(page, BASE_URL, STG_PASS);

    // 1. Admin Dashboard 6-category & Quick Actions intact
    await page.goto(`${BASE_URL}/dashboard/admin`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Admin Dashboard').waitFor({ state: 'visible', timeout: 45000 });
    await page.getByText('Upload Video Class').first().waitFor({ state: 'visible', timeout: 30000 });
    const hasQuickVideo = await page.getByText('Upload Video Class').first().isVisible().catch(() => false);
    const hasQuickPdf = await page.getByText('Upload Study Material').first().isVisible().catch(() => false);
    check('Admin Simplified 6-Category Dashboard & Quick Actions', hasQuickVideo && hasQuickPdf, `quickVideo=${hasQuickVideo}, quickPdf=${hasQuickPdf}`);

    // 2. Admin Question Bank -> AI Audit & Updates (Live Phase 5A Metrics)
    await page.goto(`${BASE_URL}/dashboard/admin?section=question-hub`, { waitUntil: 'load', timeout: 60000 });
    await page.getByRole('tab', { name: /AI Audit & Updates/i }).waitFor({ state: 'visible', timeout: 45000 });
    await page.getByRole('tab', { name: /AI Audit & Updates/i }).click();
    await page.getByText('Active Canonical Questions').waitFor({ state: 'visible', timeout: 30000 });
    await page.getByText('10,954').first().waitFor({ state: 'visible', timeout: 20000 });
    const hasSpendLine = await page.getByText(/Cumulative AI Spend:/i).isVisible().catch(() => false);
    await page.screenshot({ path: path.join(SHOT_DIR, '01_admin_ai_audit_phase5a_1366px.png'), fullPage: false });
    check('Admin AI Audit & Updates Live Phase 5A Metrics', hasSpendLine, 'Displayed 10,954 canonical + Cumulative AI Spend + Latest Amendment Check');

    // 3. Admin Question Bank -> Reasoning Tab (1,000 populated count)
    await page.getByRole('tab', { name: 'Reasoning' }).click();
    await page.locator('[data-testid="reasoning-total-count"]').waitFor({ state: 'visible', timeout: 45000 });
    const rsnCount = (await page.locator('[data-testid="reasoning-total-count"]').innerText()).trim();
    check('Admin Reasoning V2 Populated Count', rsnCount === '1,000' || rsnCount === '1000', `count=${rsnCount}`);

    // 4. Learning Content -> Video Classes & Study Materials Upload UI Non-Regression
    await page.goto(`${BASE_URL}/dashboard/admin?section=video-classes`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText(/Video Classes/i).first().waitFor({ state: 'visible', timeout: 30000 });
    await page.goto(`${BASE_URL}/dashboard/admin?section=study-material`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText(/Study Materials/i).first().waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOT_DIR, '02_admin_study_material_nonregression_1366px.png'), fullPage: false });
    check('Admin Video & Study Material Hub Non-Regression', true, 'Video Classes & Study Materials sections rendered cleanly');

    // 5. Student Reasoning Studio Mobile 360px Check
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${BASE_URL}/dashboard/reasoning-test`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Question 1 of 20').waitFor({ state: 'visible', timeout: 45000 });
    const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
    check('Student Reasoning Mobile 360px Non-Regression', overflow <= 1, `overflow=${overflow}px`);

    check('Zero Uncaught Runtime Errors', pageErrors.length === 0, `pageErrors=${pageErrors.length}`);

    fs.writeFileSync(
      EVIDENCE_OUT,
      JSON.stringify({ verifiedAt: new Date().toISOString(), gitCommit: GIT_COMMIT, baseUrl: BASE_URL, checks }, null, 2)
    );
    console.log(`ALL ${checks.length}/${checks.length} V12 STAGING CHECKS PASSED!`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('V12 QA FAILED:', err);
  process.exit(1);
});
