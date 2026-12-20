import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'mcq-audit', 'screenshots');
const PDF_OUT = path.join(process.cwd(), 'docs', 'academy-v2', 'MCQ_ADMIN_VISUAL_REVIEW.pdf');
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

async function main() {
  const cfg = loadAccess();
  const BASE_URL = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const shots = [];

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 820 },
      httpCredentials: { username: cfg.STAGING_BASIC_AUTH_USER, password: cfg.STAGING_BASIC_AUTH_PASS },
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'load', timeout: 60000 });
    await page.locator('input[name="email"], input[type="email"]').first().waitFor({ state: 'visible', timeout: 45000 });
    await page.locator('input[name="email"], input[type="email"]').first().fill('admin@anjalkaran.com');
    await page.locator('input[name="password"], input[type="password"]').first().fill(cfg.STAGING_TEST_ACCOUNT_PASS);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await dismissDialogs(page);

    await page.goto(`${BASE_URL}/dashboard/admin?section=question-hub`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Loading Admin Dashboard...').waitFor({ state: 'hidden', timeout: 45000 }).catch(() => {});
    await dismissDialogs(page);
    await page.getByRole('tab', { name: /AI Audit & Updates/i }).waitFor({ state: 'visible', timeout: 30000 });
    await page.getByRole('tab', { name: /AI Audit & Updates/i }).click();
    await page.getByText('Unique Questions (Prod)').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SHOT_DIR, '01_mcq_audit_overview.png') });
    shots.push({ file: path.join(SHOT_DIR, '01_mcq_audit_overview.png'), caption: '1. AI Audit & Updates — Real Production Inventory Overview (10,982 Unique / 14,640 Total)' });

    await page.getByRole('button', { name: /Proposed Corrections/i }).first().click();
    await page.getByText('Batch Correction Review').waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '02_mcq_batch_corrections.png') });
    shots.push({ file: path.join(SHOT_DIR, '02_mcq_batch_corrections.png'), caption: '2. Batch Correction Review (Original vs Proposed + PYQ Preservation Policy)' });

    await page.getByRole('button', { name: /New Questions/i }).first().click();
    await page.getByText('MODEL_QUESTION').first().waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '03_mcq_new_model_questions.png') });
    shots.push({ file: path.join(SHOT_DIR, '03_mcq_new_model_questions.png'), caption: '3. Newly Generated High-Importance MODEL_QUESTIONs (2023–2024 Amendments)' });

    await page.getByRole('button', { name: /Latest Amendments/i }).first().click();
    await page.getByText('Official Academic Source Registry').waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '04_mcq_amendments_and_sources.png') });
    shots.push({ file: path.join(SHOT_DIR, '04_mcq_amendments_and_sources.png'), caption: '4. Official Academic Source Registry & Active Statutory Amendments' });

    await page.getByRole('button', { name: /Automation Settings/i }).first().click();
    await page.getByText('Automation Mode & Safety Controls').waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '05_mcq_automation_settings.png') });
    shots.push({ file: path.join(SHOT_DIR, '05_mcq_automation_settings.png'), caption: '5. Automation Modes (Mode 1 Active, Mode 3 Locked OFF) & IST Schedule' });

    await ctx.close();

    const pdfCtx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const pdfPage = await pdfCtx.newPage();
    const imgBlocks = shots.map((s) => {
      const b64 = fs.readFileSync(s.file).toString('base64');
      return `<div style="page-break-after:always;padding:24px;font-family:Segoe UI,Arial,sans-serif;">
        <h2 style="margin:0 0 8px;color:#0F172A;font-size:18px;">${s.caption}</h2>
        <p style="margin:0 0 12px;color:#64748B;font-size:12px;">Staging URL: https://anjalkaran-staging.web.app/dashboard/admin?section=question-hub • Commit: ${GIT_COMMIT}</p>
        <img src="data:image/png;base64,${b64}" style="max-width:100%;max-height:730px;border:1px solid #CBD5E1;border-radius:8px;display:block;margin:0 auto;" />
      </div>`;
    }).join('');
    await pdfPage.setContent(`<!doctype html><html><body style="margin:0;background:#fff;">
      <div style="page-break-after:always;padding:48px;font-family:Segoe UI,Arial,sans-serif;">
        <h1 style="color:#D62927;margin:0 0 8px;">ANJALKARAN ACADEMY 2.0</h1>
        <h2 style="color:#0F172A;margin:0 0 20px;">Automated MCQ Audit &amp; Amendment Enrichment — Admin Visual Review</h2>
        <p style="font-size:14px;color:#334155;"><strong>Production Read-Only Inventory:</strong> 14,640 total records (10,982 unique normalized questions, zero production writes)</p>
        <p style="font-size:14px;color:#334155;"><strong>100-Question Staging Pilot:</strong> 25 correction proposals, 5 new MODEL_QUESTIONs, 63 full-bank direct amendment hits</p>
        <p style="font-size:14px;color:#15803D;"><strong>Mode 3 Autopilot:</strong> Locked OFF pending owner approval • Production Untouched</p>
      </div>
      ${imgBlocks}
    </body></html>`, { waitUntil: 'load' });
    await pdfPage.pdf({ path: PDF_OUT, format: 'A4', landscape: true, printBackground: true });
    await pdfCtx.close();

    console.log(`GENERATED PDF: ${PDF_OUT} (${shots.length} live screenshots)`);
    await browser.close();
    process.exit(0);
  } catch (err) {
    console.error('MCQ Admin UI verification failed:', err);
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
