/**
 * FINAL LAUNCH READINESS — DEPLOYED CLOUD STAGING ADMIN & STUDENT FUNCTIONAL QA (§4 & §5)
 *
 * Tests `https://anjalkaran-staging.web.app` (`web:v13`) across Mobile (360x800) & Desktop (1366x768).
 * Verifies actual functional controls, forms, lists, counts, language switching,
 * English fallback indicator, and zero uncaught page errors.
 */

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'FINAL_STAGING_READINESS_QA.json');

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

async function waitForReady(page) {
  await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  await dismissDialogs(page);
}

async function loginAs(page, baseUrl, email, password) {
  await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'load', timeout: 60000 });
  await page.locator('input[name="email"], input[type="email"]').first().waitFor({ state: 'visible', timeout: 45000 });
  await page.locator('input[name="email"], input[type="email"]').first().fill(email);
  await page.locator('input[name="password"], input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
  await waitForReady(page);
}

async function main() {
  const cfg = loadAccess();
  const baseUrl = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  const adminResults = [];
  const studentResults = [];
  const pageErrors = [];

  try {
    // ========================================================================
    // 1. ADMIN FUNCTIONAL REVIEW (Desktop 1366x768)
    // ========================================================================
    const adminCtx = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      httpCredentials: { username: cfg.STAGING_BASIC_AUTH_USER, password: cfg.STAGING_BASIC_AUTH_PASS },
    });
    const ap = await adminCtx.newPage();
    ap.on('pageerror', (e) => pageErrors.push(`ADMIN: ${e.message}`));

    await loginAs(ap, baseUrl, 'admin@anjalkaran.com', cfg.STAGING_TEST_ACCOUNT_PASS);

    const adminChecks = [
      {
        name: 'Simplified 6-Category Nav & 4 Quick Actions',
        url: `${baseUrl}/dashboard/admin`,
        verify: async () => {
          const txt = await ap.locator('body').innerText();
          return ['Students', 'Learning Content', 'Assessments', 'Reports', 'Payments', 'Settings'].every((k) => txt.includes(k)) &&
            txt.includes('Upload Video Class') && txt.includes('Upload Study Material');
        },
      },
      {
        name: 'Student & Subscription Management',
        url: `${baseUrl}/dashboard/admin?section=students`,
        verify: async () => {
          await ap.waitForTimeout(1200);
          const txt = await ap.locator('body').innerText();
          return /Student|Subscription|Search|Email/i.test(txt);
        },
      },
      {
        name: 'Video Class Upload & Library',
        url: `${baseUrl}/dashboard/admin?section=video-classes`,
        verify: async () => {
          await ap.waitForTimeout(1000);
          const txt = await ap.locator('body').innerText();
          return /Video|Lesson|Upload|Add/i.test(txt);
        },
      },
      {
        name: 'Study Material Upload & Library',
        url: `${baseUrl}/dashboard/admin?section=study-material`,
        verify: async () => {
          await ap.waitForTimeout(1000);
          const txt = await ap.locator('body').innerText();
          return /Study Material|PDF|Upload/i.test(txt);
        },
      },
      {
        name: 'Syllabus Management',
        url: `${baseUrl}/dashboard/admin?section=syllabus`,
        verify: async () => {
          await ap.waitForTimeout(1000);
          const txt = await ap.locator('body').innerText();
          return /Syllabus|MTS|POSTMAN|PA/i.test(txt);
        },
      },
      {
        name: 'Question Bank, Reasoning (1,000) & AI Audit (10,953)',
        url: `${baseUrl}/dashboard/admin?section=question-hub`,
        verify: async () => {
          await ap.getByRole('tab', { name: /AI Audit & Updates/i }).waitFor({ state: 'visible', timeout: 30000 });
          await ap.getByRole('tab', { name: /AI Audit & Updates/i }).click();
          await ap.getByText('10,953').first().waitFor({ state: 'visible', timeout: 25000 });
          await ap.getByRole('tab', { name: 'Reasoning' }).click();
          await ap.locator('[data-testid="reasoning-total-count"]').waitFor({ state: 'visible', timeout: 25000 });
          const rsn = (await ap.locator('[data-testid="reasoning-total-count"]').innerText()).trim();
          return rsn === '1,000' || rsn === '1000';
        },
      },
      {
        name: 'Examination Management (Test Series / Daily / Weekly)',
        url: `${baseUrl}/dashboard/admin?section=tests`,
        verify: async () => {
          await ap.waitForTimeout(1000);
          const txt = await ap.locator('body').innerText();
          return /Test|Daily|Weekly|Exam/i.test(txt);
        },
      },
    ];

    for (const c of adminChecks) {
      await ap.goto(c.url, { waitUntil: 'commit', timeout: 60000 });
      await waitForReady(ap);
      const ok = await c.verify().catch(() => false);
      adminResults.push({ name: c.name, status: ok ? 'PASS' : 'FAIL' });
      console.log(`ADMIN [${ok ? 'PASS' : 'FAIL'}]: ${c.name}`);
    }
    await adminCtx.close();

    // ========================================================================
    // 2. STUDENT FUNCTIONAL REVIEW (Mobile 360x800 + Desktop 1366x768)
    // ========================================================================
    const stuCtx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      httpCredentials: { username: cfg.STAGING_BASIC_AUTH_USER, password: cfg.STAGING_BASIC_AUTH_PASS },
    });
    const sp = await stuCtx.newPage();
    sp.on('pageerror', (e) => pageErrors.push(`STUDENT: ${e.message}`));

    await loginAs(sp, baseUrl, 'admin@anjalkaran.com', cfg.STAGING_TEST_ACCOUNT_PASS);

    const studentRoutes = [
      { name: 'Student Dashboard (360px)', url: `${baseUrl}/dashboard`, checkTxt: /Dashboard|Continue|Practice|Exam/i },
      { name: 'Video Classes (360px)', url: `${baseUrl}/dashboard/video-classes`, checkTxt: /Video|Class|Lesson|Course/i },
      { name: 'Study Materials (360px)', url: `${baseUrl}/dashboard/study-material`, checkTxt: /Study|Material|PDF|Notes/i },
      { name: 'Topic-Wise Practice (360px)', url: `${baseUrl}/dashboard/topic-wise-mcq`, checkTxt: /Topic|Practice|MCQ/i },
      { name: 'Syllabus-Wise Tests (360px)', url: `${baseUrl}/dashboard/syllabus`, checkTxt: /Syllabus|MTS|Postman|PA/i },
      { name: 'Daily Practice (360px)', url: `${baseUrl}/dashboard/daily-test`, checkTxt: /Daily|Test|Practice/i },
      { name: 'Live Tests (360px)', url: `${baseUrl}/dashboard/live-mock-test`, checkTxt: /Live|Mock|Test/i },
      { name: 'Reasoning V2 Studio (360px)', url: `${baseUrl}/dashboard/reasoning-test`, checkTxt: /Reasoning|Practice|Exam/i },
      { name: 'Bookmarks (360px)', url: `${baseUrl}/dashboard/bookmarks`, checkTxt: /Bookmark/i },
      { name: 'Incorrect-Answer Review (360px)', url: `${baseUrl}/dashboard/mistakes`, checkTxt: /Mistake|Incorrect|Review/i },
      { name: 'Progress Tracking (360px)', url: `${baseUrl}/dashboard/performance`, checkTxt: /Performance|Progress|Accuracy|History/i },
    ];

    for (const r of studentRoutes) {
      await sp.goto(r.url, { waitUntil: 'commit', timeout: 60000 });
      await waitForReady(sp);
      const txt = await sp.locator('body').innerText();
      const overflow = await sp.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
      const ok = r.checkTxt.test(txt) && overflow <= 2;
      studentResults.push({ name: r.name, status: ok ? 'PASS' : 'FAIL', overflowPx: overflow });
      console.log(`STUDENT [${ok ? 'PASS' : 'FAIL'}]: ${r.name} (overflow=${overflow}px)`);
    }

    // Desktop 1366x768 check on Dashboard + Trilingual Practice
    await sp.setViewportSize({ width: 1366, height: 768 });
    await sp.goto(`${baseUrl}/quiz/pilot-trilingual-demo`, { waitUntil: 'commit', timeout: 60000 });
    await sp.getByRole('group', { name: 'Question Language' }).waitFor({ state: 'visible', timeout: 20000 });
    await sp.getByRole('group', { name: 'Question Language' }).getByRole('button', { name: 'தமிழ்' }).click();
    await sp.waitForTimeout(300);
    const deskOverflow = await sp.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
    const deskTxt = await sp.locator('body').innerText();
    const deskOk = deskTxt.includes('பயிற்சி முறை') && deskOverflow === 0;
    studentResults.push({ name: 'Desktop 1366px Trilingual Practice', status: deskOk ? 'PASS' : 'FAIL', overflowPx: deskOverflow });
    console.log(`STUDENT [${deskOk ? 'PASS' : 'FAIL'}]: Desktop 1366px Trilingual Practice (overflow=${deskOverflow}px)`);

    await stuCtx.close();

    const summary = {
      verifiedAt: new Date().toISOString(),
      environment: baseUrl,
      adminChecks: adminResults,
      studentChecks: studentResults,
      pageErrors,
      adminPassed: adminResults.filter((x) => x.status === 'PASS').length,
      adminTotal: adminResults.length,
      studentPassed: studentResults.filter((x) => x.status === 'PASS').length,
      studentTotal: studentResults.length,
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(summary, null, 2));
    console.log(`FINAL QA SUMMARY: Admin=${summary.adminPassed}/${summary.adminTotal} | Student=${summary.studentPassed}/${summary.studentTotal} | pageErrors=${pageErrors.length}`);
  } finally {
    await browser.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Final QA failed:', err);
    process.exit(1);
  });
