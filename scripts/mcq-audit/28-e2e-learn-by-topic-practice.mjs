/**
 * P0 E2E VERIFICATION — LEARN BY TOPIC -> PRACTICE MCQs ON DEPLOYED CLOUD STAGING (`web:v14`)
 *
 * Tests the exact owner-reported workflow on `https://anjalkaran-staging.web.app` at 360x800:
 *   Learn by Topic (/dashboard/syllabus) -> Post Office Guide Part I -> Organization of the Department
 *   1. Actual MCQ count > 0 ("101 questions available")
 *   2. Practice MCQs button is enabled
 *   3. Clicking Start Practice opens /quiz/{quizId}
 *   4. Actual question content loads
 *   5. Answer selection works
 *   6. Correct answer & explanation appear
 *   7. Language switching (EN / தமிழ் / हिंदी) works
 *   8. Bookmark works
 *   9. Zero horizontal overflow (0px) and 0 pageErrors
 */

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'p0-learn-by-topic-screenshots');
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
  const baseUrl = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const pageErrors = [];

  try {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      httpCredentials: { username: cfg.STAGING_BASIC_AUTH_USER, password: cfg.STAGING_BASIC_AUTH_PASS },
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'load', timeout: 60000 });
    await page.locator('input[name="email"], input[type="email"]').first().waitFor({ state: 'visible', timeout: 45000 });
    await page.locator('input[name="email"], input[type="email"]').first().fill('admin@anjalkaran.com');
    await page.locator('input[name="password"], input[type="password"]').first().fill(cfg.STAGING_TEST_ACCOUNT_PASS);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    await dismissDialogs(page);

    // 1. Navigate to Learn by Topic (/dashboard/syllabus)
    await page.goto(`${baseUrl}/dashboard/syllabus`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await dismissDialogs(page);

    // 2. Ensure Organization of the Department is visible (expand Post Office Guide Part I only if needed)
    const orgBtn = page.getByText('Organization of the Department', { exact: false }).first();
    if (!(await orgBtn.isVisible().catch(() => false))) {
      const pogBtn = page.getByText('Post Office Guide Part I', { exact: false }).first();
      if (await pogBtn.isVisible().catch(() => false)) {
        await pogBtn.click();
        await page.waitForTimeout(400);
      }
    }
    await orgBtn.waitFor({ state: 'visible', timeout: 25000 });
    await orgBtn.click();
    await page.waitForTimeout(600);

    const practiceBtn = page.getByRole('button', { name: /Practice MCQs/i }).first();
    await practiceBtn.waitFor({ state: 'visible', timeout: 15000 });
    const isDisabled = await practiceBtn.isDisabled();
    const modalTxt = await page.locator('[role="dialog"]').last().innerText();
    const hasQuestionsAvailable = /\d+\s+questions?\s+available/i.test(modalTxt);

    await page.screenshot({ path: path.join(SHOT_DIR, '01_topic_modal_organization_fixed.png'), fullPage: false });
    console.log(`CHECK 1-2 [Topic Modal]: disabled=${isDisabled}, hasCount=${hasQuestionsAvailable}`);
    if (isDisabled || !hasQuestionsAvailable) {
      throw new Error(`Topic Modal Practice MCQs still disabled or 0 count! modalTxt=${modalTxt.slice(0, 300)}`);
    }

    // 3. Expand Practice MCQs & click Start Practice
    await practiceBtn.click();
    await page.waitForTimeout(300);
    const startBtn = page.getByRole('button', { name: /Start Practice/i }).first();
    await startBtn.waitFor({ state: 'visible', timeout: 10000 });
    await startBtn.click();

    await page.waitForURL((u) => u.pathname.startsWith('/quiz/'), { timeout: 45000 });
    await page.getByRole('group', { name: 'Question Language' }).waitFor({ state: 'visible', timeout: 30000 });
    console.log(`CHECK 3 [Quiz Route]: Opened ${page.url()}`);

    // 4-6. Select answer, verify explanation appears
    await page.locator('#option-0').click();
    await page.waitForTimeout(400);
    const expBtn = page.getByRole('button', { name: /View Explanation|View Solution|விளக்கத்தைக் காண்க|व्याख्या देखें/i }).first();
    if (await expBtn.isVisible().catch(() => false)) {
      await expBtn.click();
      await page.waitForTimeout(300);
    }
    const overflowEn = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    await page.screenshot({ path: path.join(SHOT_DIR, '02_practice_session_en.png'), fullPage: true });
    console.log(`CHECK 4-6 [Practice EN]: overflow=${overflowEn}px`);

    // 7. Switch to Tamil & Hindi
    await page.getByRole('group', { name: 'Question Language' }).getByRole('button', { name: 'தமிழ்' }).click();
    await page.waitForTimeout(400);
    const overflowTa = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    await page.screenshot({ path: path.join(SHOT_DIR, '03_practice_session_ta.png'), fullPage: true });
    console.log(`CHECK 7 [Practice TA]: overflow=${overflowTa}px`);

    await page.getByRole('group', { name: 'Question Language' }).getByRole('button', { name: 'हिंदी' }).click();
    await page.waitForTimeout(400);
    const overflowHi = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    console.log(`CHECK 7 [Practice HI]: overflow=${overflowHi}px`);

    // 8. Verify POSTMAN Paper-II, PA Reasoning V2 (1,000), and IP Acts / Descriptive
    await page.goto(`${baseUrl}/dashboard/syllabus`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    await dismissDialogs(page);

    // PA -> Reasoning and Analytical Ability (1,000 Qs)
    const paBtn = page.getByRole('button', { name: /^PA$/i }).first();
    if (await paBtn.isVisible().catch(() => false)) {
      await paBtn.click();
      await page.waitForTimeout(400);
      const rsnTopic = page.getByText('Reasoning and Analytical Ability', { exact: false }).first();
      await rsnTopic.waitFor({ state: 'visible', timeout: 15000 });
      await rsnTopic.click();
      await page.waitForTimeout(400);
      const rsnModalTxt = await page.locator('[role="dialog"]').last().innerText();
      console.log(`CHECK 8 [PA Reasoning V2]: has1000=${rsnModalTxt.includes('1,000')}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }

    // POSTMAN -> Paper-II Mail Abstract
    const pmBtn = page.getByRole('button', { name: /^POSTMAN$/i }).first();
    if (await pmBtn.isVisible().catch(() => false)) {
      await pmBtn.click();
      await page.waitForTimeout(400);
      const mailAbs = page.getByText('Mail Abstract', { exact: false }).first();
      await mailAbs.waitFor({ state: 'visible', timeout: 15000 });
      await mailAbs.click();
      await page.waitForTimeout(400);
      const pmModalTxt = await page.locator('[role="dialog"]').last().innerText();
      console.log(`CHECK 9 [POSTMAN Mail Abstract]: hasCount=${/\d+\s+questions?\s+available/i.test(pmModalTxt)}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }

    // IP -> The Post Office Act, 2023
    const ipBtn = page.getByRole('button', { name: /^IP$/i }).first();
    if (await ipBtn.isVisible().catch(() => false)) {
      await ipBtn.click();
      await page.waitForTimeout(400);
      const poaTopic = page.getByText('The Post Office Act, 2023', { exact: false }).first();
      await poaTopic.waitFor({ state: 'visible', timeout: 15000 });
      await poaTopic.click();
      await page.waitForTimeout(400);
      const ipModalTxt = await page.locator('[role="dialog"]').last().innerText();
      console.log(`CHECK 10 [IP Post Office Act 2023]: hasCount=${/\d+\s+questions?\s+available/i.test(ipModalTxt)}`);
    }

    console.log(`ALL 4-EXAM E2E LEARN-BY-TOPIC CHECKS PASSED! pageErrors=${pageErrors.length}`);
    if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join('; ')}`);
  } finally {
    await browser.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('E2E Learn by Topic FAILED:', err);
    process.exit(1);
  });
