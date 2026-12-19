/**
 * Stage 3 Automated Visual Screenshot & E2E Mobile Recording Suite.
 * Uses local system Chrome via playwright-core against isolated staging (http://localhost:9002).
 * NEVER exposes passwords or secrets in screenshots or logs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const BASE_URL = 'http://localhost:9002';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'screenshots');

function getStagingPassword() {
  if (process.env.STAGING_TEST_PASSWORD) return process.env.STAGING_TEST_PASSWORD;
  const raw = fs.readFileSync(path.join(process.cwd(), '.staging-credentials.local'), 'utf8');
  const m = raw.match(/^SHARED_STAGING_PASSWORD=(.+)$/m);
  if (!m) throw new Error('Missing SHARED_STAGING_PASSWORD in .staging-credentials.local');
  return m[1].trim();
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

async function waitQuiet(page, ms = 1000) {
  await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(ms);
}

async function measurePage(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    url: window.location.pathname,
  }));
}

async function dismissModals(page) {
  for (let i = 0; i < 3; i++) {
    const dialog = page.locator('[role="dialog"]').first();
    if (await dialog.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await waitQuiet(page, 400);
    } else {
      break;
    }
  }
}

async function loginAs(page, email, password) {
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
  const emailInput = page.locator('input[name="email"], input[type="email"], input[placeholder*="email" i]').first();
  const passInput = page.locator('input[name="password"], input[type="password"]').first();
  await emailInput.waitFor({ state: 'visible', timeout: 15000 });
  await emailInput.fill(email);
  await passInput.fill(password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 20000 });
  await waitQuiet(page, 1800);
  await dismissModals(page);
}

async function logout(page) {
  await page.goto(`${BASE_URL}/dashboard/profile`, { waitUntil: 'domcontentloaded' });
  await waitQuiet(page, 1000);
  const logoutBtn = page.getByRole('button', { name: /log out/i });
  if (await logoutBtn.isVisible().catch(() => false)) {
    await logoutBtn.click();
    await page.waitForURL((u) => u.pathname === '/' || u.pathname.startsWith('/auth'), { timeout: 15000 });
    await waitQuiet(page, 800);
  }
}

async function run() {
  const password = getStagingPassword();
  const dir360 = path.join(OUT_DIR, '360x800');
  const dir390 = path.join(OUT_DIR, '390x844');
  const dir1366 = path.join(OUT_DIR, '1366x768');
  ensureDir(dir360);
  ensureDir(dir390);
  ensureDir(dir1366);

  const manifest = [];
  const consoleErrors = [];

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const capture = async (page, folder, filename, label, group) => {
    const filePath = path.join(folder, filename);
    await page.screenshot({ path: filePath, fullPage: false });
    const metrics = await measurePage(page);
    manifest.push({
      file: path.relative(OUT_DIR, filePath).replace(/\\/g, '/'),
      label,
      group,
      viewport: path.basename(folder),
      ...metrics,
    });
    console.log(`CAPTURED [${path.basename(folder)}] ${filename} (overflow: ${metrics.overflowPx}px)`);
  };

  try {
    // =========================================================================
    // 1. MOBILE 360x800 — PUBLIC & STUDENT SCREENS (WITH VIDEO RECORDING)
    // =========================================================================
    const ctx360 = await browser.newContext({
      viewport: { width: 360, height: 800 },
      recordVideo: { dir: OUT_DIR, size: { width: 360, height: 800 } },
    });
    const page = await ctx360.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[360] ${msg.text()}`);
    });

    // 01. Public Homepage (EN, TA, HI)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 1000);
    await capture(page, dir360, '01_homepage_en.png', '01. Public Homepage (English)', 'Public & Auth');

    await page.getByRole('button', { name: 'தமிழ்' }).click();
    await waitQuiet(page, 500);
    await capture(page, dir360, '01b_homepage_tamil.png', '01b. Public Homepage (Tamil)', 'Multilingual');

    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await waitQuiet(page, 500);
    await capture(page, dir360, '01c_homepage_hindi.png', '01c. Public Homepage (Hindi)', 'Multilingual');

    // 02. Login & 03. Registration
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 800);
    await capture(page, dir360, '02_login.png', '02. Login Screen', 'Public & Auth');

    await page.goto(`${BASE_URL}/auth/register`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 800);
    await capture(page, dir360, '03_registration.png', '03. Registration Screen', 'Public & Auth');

    // 04. New Free Student Dashboard + Locked Premium Lesson
    await loginAs(page, 'mts.free@staging.anjalkaran.local', password);
    await capture(page, dir360, '04_new_student_dashboard.png', '04. New Student Dashboard (Free MTS)', 'Dashboard');

    await page.goto(`${BASE_URL}/dashboard/video-classes`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 1200);
    const premBtnFree = page.getByText('BODMAS & Simplification').first();
    if (await premBtnFree.isVisible().catch(() => false)) {
      await premBtnFree.click();
      await waitQuiet(page, 1000);
      await capture(page, dir360, '14_locked_premium_lesson.png', '14. Locked Premium Lesson (Free Account)', 'Video Classroom');
    }
    await logout(page);

    // 05. Returning MTS Pro Student Journey (Dashboard -> Learn by Topic L1/L2/L3 -> Video -> Notes -> Practice -> Mistakes -> Profile)
    await loginAs(page, 'mts.pro@staging.anjalkaran.local', password);
    await capture(page, dir360, '05_returning_student_dashboard.png', '05. Returning Student Dashboard (MTS Pro)', 'Dashboard');

    // 06. Course Selection Dropdown
    const courseBtn = page.getByRole('button', { name: /change selected examination/i });
    if (await courseBtn.isVisible().catch(() => false)) {
      await courseBtn.click();
      await waitQuiet(page, 400);
      await capture(page, dir360, '06_course_selection.png', '06. Course Selection Switcher', 'Dashboard');
      await page.keyboard.press('Escape');
      await waitQuiet(page, 300);
    }

    // 07. Learn by Topic — Level 1 (Subject Selection)
    await page.goto(`${BASE_URL}/dashboard/syllabus`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 1200);
    await capture(page, dir360, '07_learn_by_topic_level1_subjects.png', '07. Learn by Topic — Level 1 (Select Subject)', 'Learn by Topic');

    // 10. Topic Search Results ("BODMAS")
    const searchInput = page.getByPlaceholder(/search topics/i);
    await searchInput.fill('BODMAS');
    await waitQuiet(page, 600);
    await capture(page, dir360, '10_topic_search_results.png', '10. Topic Search Results (BODMAS)', 'Learn by Topic');
    await searchInput.fill('');
    await waitQuiet(page, 600);

    // 08. Learn by Topic — Level 2 (Basic Arithmetic Topics)
    const arithBtn = page.getByRole('button', { name: /Basic Arithmetic/i }).first();
    await arithBtn.scrollIntoViewIfNeeded();
    await arithBtn.click();
    await page.getByText('All Subjects').waitFor({ state: 'visible', timeout: 8000 });
    await waitQuiet(page, 500);
    await capture(page, dir360, '08_learn_by_topic_level2_topics.png', '08. Learn by Topic — Level 2 (Select Topic)', 'Learn by Topic');

    // 09. Learn by Topic — Level 3 (Topic Bottom Sheet — BODMAS)
    await page.getByRole('button', { name: /01\.\s*BODMAS/i }).first().click();
    await page.getByText('Watch Video Class').waitFor({ state: 'visible', timeout: 8000 });
    await waitQuiet(page, 500);
    await capture(page, dir360, '09_learn_by_topic_level3_sheet.png', '09. Learn by Topic — Level 3 (Topic Bottom Sheet)', 'Learn by Topic');
    await page.keyboard.press('Escape');
    await waitQuiet(page, 400);

    // 11. Video Classroom + 12. Free Video Player + 13. Premium Video Player
    await page.goto(`${BASE_URL}/dashboard/video-classes`, { waitUntil: 'domcontentloaded' });
    await page.getByText('BODMAS & Simplification').first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    await waitQuiet(page, 600);
    await capture(page, dir360, '11_video_classroom.png', '11. Video Classroom Catalog', 'Video Classroom');

    const freeVid = page.getByText('Payment of Postage').first();
    if (await freeVid.isVisible().catch(() => false)) {
      await freeVid.click();
      await waitQuiet(page, 1000);
      await capture(page, dir360, '12_free_video_player.png', '12. Free Video Player', 'Video Classroom');
      await page.getByRole('button', { name: /all video classes/i }).click();
      await waitQuiet(page, 600);
    }

    const premVid = page.getByText('BODMAS & Simplification').first();
    if (await premVid.isVisible().catch(() => false)) {
      await premVid.click();
      await waitQuiet(page, 1200);
      await capture(page, dir360, '13_premium_video_player.png', '13. Premium Video Player (Staging Mock + Watermark)', 'Video Classroom');
    }

    // 15. Study Materials & 16. Reader
    await page.goto(`${BASE_URL}/dashboard/study-material`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 1000);
    await capture(page, dir360, '15_study_materials.png', '15. Study Materials', 'Learning Resources');

    await page.goto(`${BASE_URL}/dashboard/read-material/mat-bodmas-1`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(page, 1000);
    await capture(page, dir360, '16_material_reader.png', '16. Study Material / PDF Reader', 'Learning Resources');

    // 17. Quick Practice, 19. Mock Test, 24. My Mistakes, 25. Study Planner, 26. Daily Challenge, 27. Performance, 28. Bookmarks, 29. PYQ, 30. Amendments, 31. Subscription Plans, 32-34. Profile + Payment History + Devices
    const studentRoutes = [
      ['/dashboard/practice', '17_practice_hub.png', '17. Practice Hub', 'Practice & Exams'],
      ['/dashboard/tests', '19_tests_hub.png', '19. Tests & Mock Hub', 'Practice & Exams'],
      ['/dashboard/mock-test', '19b_mock_test_instructions.png', '19b. Mock Test Setup', 'Practice & Exams'],
      ['/dashboard/history', '23_exam_history.png', '23. Exam History & Review', 'Practice & Exams'],
      ['/dashboard/mistakes', '24_my_mistakes.png', '24. My Mistake Book', 'Practice & Exams'],
      ['/dashboard/study-planner', '25_study_planner.png', '25. Smart Study Planner', 'Planner & Analytics'],
      ['/dashboard/daily-challenge', '26_daily_challenge.png', '26. Daily 15-Minute Challenge', 'Planner & Analytics'],
      ['/dashboard/performance', '27_performance_dashboard.png', '27. Performance Dashboard', 'Planner & Analytics'],
      ['/dashboard/bookmarks', '28_bookmarks.png', '28. Bookmarks', 'Learning Resources'],
      ['/dashboard/pyq', '29_previous_year_questions.png', '29. Previous-Year Question Centre', 'Learning Resources'],
      ['/dashboard/amendments', '30_latest_amendments.png', '30. Latest Amendment Centre', 'Learning Resources'],
      ['/dashboard/upgrade', '31_subscription_plans.png', '31. Subscription Plans', 'Account & Billing'],
      ['/dashboard/profile', '33_student_profile.png', '33. Student Profile', 'Account & Billing'],
    ];

    for (const [route, fname, lbl, grp] of studentRoutes) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
      await waitQuiet(page, 1000);
      await capture(page, dir360, fname, lbl, grp);
    }

    // Scroll Profile down to capture Payment History & Device Management clearly
    await page.evaluate(() => window.scrollTo(0, 620));
    await waitQuiet(page, 500);
    await capture(page, dir360, '32_payment_history_and_devices.png', '32 & 34. Payment History & Device Management', 'Account & Billing');

    await logout(page);

    // Multilingual Authenticated Screens (Tamil & Hindi)
    await loginAs(page, 'tamil.student@staging.anjalkaran.local', password);
    await capture(page, dir360, '05b_dashboard_tamil.png', '05b. Tamil Student Dashboard', 'Multilingual');
    await logout(page);

    await loginAs(page, 'hindi.student@staging.anjalkaran.local', password);
    await capture(page, dir360, '05c_dashboard_hindi.png', '05c. Hindi Student Dashboard', 'Multilingual');

    const videoFile = await page.video()?.path();
    await ctx360.close();
    if (videoFile && fs.existsSync(videoFile)) {
      const targetVideo = path.join(OUT_DIR, 'E2E_STUDENT_JOURNEY_360x800.webm');
      if (fs.existsSync(targetVideo)) fs.unlinkSync(targetVideo);
      fs.renameSync(videoFile, targetVideo);
      console.log(`SAVED E2E VIDEO: ${targetVideo}`);
    }

    // =========================================================================
    // 2. SECONDARY MOBILE 390x844 — KEY LEARNING SCREENS
    // =========================================================================
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p390 = await ctx390.newPage();
    await p390.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p390, 800);
    await capture(p390, dir390, '01_homepage_390.png', 'Homepage (390×844)', 'Secondary Mobile');
    await loginAs(p390, 'mts.pro@staging.anjalkaran.local', password);
    await capture(p390, dir390, '05_dashboard_390.png', 'Dashboard (390×844)', 'Secondary Mobile');
    await p390.goto(`${BASE_URL}/dashboard/syllabus`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p390, 1000);
    await capture(p390, dir390, '07_learn_by_topic_390.png', 'Learn by Topic (390×844)', 'Secondary Mobile');
    await p390.goto(`${BASE_URL}/dashboard/profile`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p390, 900);
    await capture(p390, dir390, '33_profile_390.png', 'Profile (390×844)', 'Secondary Mobile');
    await ctx390.close();

    // =========================================================================
    // 3. DESKTOP 1366x768 — STUDENT + ADMIN PANEL 2.0
    // =========================================================================
    const ctx1366 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const p1366 = await ctx1366.newPage();
    p1366.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[1366] ${msg.text()}`);
    });

    await p1366.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p1366, 800);
    await capture(p1366, dir1366, '01_homepage_desktop.png', '01. Homepage (Desktop 1366×768)', 'Desktop & Admin');

    await loginAs(p1366, 'admin@anjalkaran.com', password);
    await capture(p1366, dir1366, '05_dashboard_desktop.png', '05. Dashboard with 6-Item Sidebar (Desktop)', 'Desktop & Admin');

    await p1366.goto(`${BASE_URL}/dashboard/admin`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p1366, 1200);
    await capture(p1366, dir1366, '35_admin_dashboard.png', '35. Admin Dashboard Overview', 'Desktop & Admin');

    await p1366.goto(`${BASE_URL}/dashboard/admin?section=video-classes`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p1366, 2000);
    const addLessonBtn = p1366.getByRole('button', { name: /add new lesson/i });
    if (!(await addLessonBtn.isVisible().catch(() => false))) {
      const hubVideo = p1366.getByText(/Video Lecture Bank|Video Classes/i).first();
      if (await hubVideo.isVisible().catch(() => false)) {
        await hubVideo.click();
        await waitQuiet(p1366, 1200);
      }
    }
    await addLessonBtn.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await capture(p1366, dir1366, '36_admin_video_library.png', '36. Admin Video Library 2.0', 'Desktop & Admin');

    if (await addLessonBtn.isVisible().catch(() => false)) {
      await addLessonBtn.click();
      await waitQuiet(p1366, 600);
      await capture(p1366, dir1366, '37_admin_add_lesson_wizard.png', '37. Admin 5-Step Add New Lesson Wizard', 'Desktop & Admin');

      await p1366.getByRole('button', { name: /bulk import/i }).click();
      await waitQuiet(p1366, 600);
      await capture(p1366, dir1366, '38_admin_bulk_video_import.png', '38. Admin Bulk Episode Import (B-MATH-EP001)', 'Desktop & Admin');
    }

    await p1366.goto(`${BASE_URL}/dashboard/admin?section=topic-mcq`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p1366, 2000);
    await capture(p1366, dir1366, '39_admin_question_management.png', '39. Admin Question / MCQ Bank Management', 'Desktop & Admin');

    await p1366.goto(`${BASE_URL}/dashboard/admin?section=subscriptions`, { waitUntil: 'domcontentloaded' });
    await waitQuiet(p1366, 2000);
    await capture(p1366, dir1366, '40_admin_subscription_management.png', '40. Admin Subscription & Payment Management', 'Desktop & Admin');

    await ctx1366.close();
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(OUT_DIR, 'capture-manifest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: manifest.length, consoleErrors, items: manifest }, null, 2)
  );
  console.log(`\nVisual capture complete: ${manifest.length} screenshots, ${consoleErrors.length} console errors.`);
}

run().catch((err) => {
  console.error('Visual capture failed:', err);
  process.exit(1);
});
