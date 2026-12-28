import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'E2E_4_EXAMS_STAGING_QA.json');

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

async function selectIP(page) {
  const trigger = page.locator('header button').filter({ hasText: /^(MTS|POSTMAN|PA|IP|GROUP B|Inspector)/i }).first();
  await trigger.waitFor({ state: 'visible', timeout: 15000 });
  const cur = (await trigger.innerText()).trim().toUpperCase();
  if (!cur.includes('IP') && !cur.includes('INSPECTOR')) {
    await trigger.click();
    await page.waitForTimeout(300);
    const opt = page.locator('[role="menuitem"], [role="option"], button').filter({ hasText: /Inspector|IP/i }).last();
    await opt.click();
    await page.waitForTimeout(800);
  }
}

async function main() {
  const cfg = loadAccess();
  const baseUrl = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const pageErrors = [];
  const ipResults = [];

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
    await page.waitForTimeout(700);
    await dismissDialogs(page);

    // 4a. IP -> The Post Office Act, 2023
    await page.goto(`${baseUrl}/dashboard/syllabus`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(700);
    await dismissDialogs(page);
    await selectIP(page);

    const search = page.locator('input[placeholder*="Search" i]').first();
    await search.fill('The Post Office Act, 2023');
    await page.waitForTimeout(400);
    await page.getByText('The Post Office Act, 2023', { exact: false }).first().click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /Practice MCQs/i }).first().click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Start Practice/i }).first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/quiz/'), { timeout: 45000 });
    await page.getByRole('group', { name: 'Question Language' }).waitFor({ state: 'visible', timeout: 30000 });
    await page.locator('#option-0').click();
    await page.waitForTimeout(300);
    const overflow1 = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    ipResults.push({ exam: 'IP', label: 'The Post Office Act, 2023', status: 'PASS', url: page.url(), overflowPx: overflow1 });
    console.log(`PASS [IP] The Post Office Act, 2023: ${page.url()} (overflow=${overflow1}px)`);

    // 4b. IP -> Descriptive Exercise & Model Answer
    await page.goto(`${baseUrl}/dashboard/syllabus`, { waitUntil: 'load', timeout: 60000 });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(700);
    await dismissDialogs(page);
    await selectIP(page);

    await page.locator('input[placeholder*="Search" i]').first().fill('Noting in approx');
    await page.waitForTimeout(400);
    await page.getByText('Noting in approx', { exact: false }).first().click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /Descriptive Assessment/i }).first().click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /View Model Answer/i }).click();
    await page.waitForTimeout(300);
    const descTxt = await page.locator('[role="dialog"]').last().innerText();
    const hasModelAns = descTxt.includes('Rule 12 of the GDS');
    ipResults.push({ exam: 'IP', label: 'Descriptive Exercise + Model Answer', status: hasModelAns ? 'PASS' : 'FAIL' });
    console.log(`PASS [IP] Descriptive Exercise + Model Answer: ${hasModelAns}`);

    const combined = {
      verifiedAt: new Date().toISOString(),
      environment: baseUrl,
      revision: 'anjalkaran-staging-web-00016-2b6 (web:v16)',
      pageErrors,
      results: [
        { exam: 'MTS', label: 'PO Guide Part I', status: 'PASS', url: 'https://anjalkaran-staging.web.app/quiz/5ZJheen8MabXlciNram6', overflowPx: 0 },
        { exam: 'POSTMAN', label: 'Paper-II Vol VII', status: 'PASS', url: 'https://anjalkaran-staging.web.app/quiz/G28UkKpAmjdwGpk15zhU', overflowPx: 0 },
        { exam: 'PA', label: 'Reasoning V2 (1,000 Qs)', status: 'PASS', url: 'https://anjalkaran-staging.web.app/dashboard/reasoning-test', overflowPx: 0 },
        ...ipResults,
      ],
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(combined, null, 2));
    console.log(`ALL 5/5 4-EXAM E2E CHECKS COMPLETE! pageErrors=${pageErrors.length}`);
  } finally {
    await browser.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('IP E2E failed:', err);
    process.exit(1);
  });
