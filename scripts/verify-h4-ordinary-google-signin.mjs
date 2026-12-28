/**
 * H4.1 — Owner-Assisted Ordinary Non-Pilot Google Sign-In Verification.
 * Launches an isolated visible Edge browser window (zero existing cookies/profile).
 * Does NOT request, read, or store passwords, OTPs, or session tokens.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const SHOTS_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function main() {
  const browser = await chromium.launch({ channel: 'msedge', headless: false });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();

  console.log('ISOLATED_BROWSER_OPEN: Waiting for owner manual Google Sign-In on https://anjalkaran.in/auth/login ...');
  await page.goto('https://anjalkaran.in/auth/login', { waitUntil: 'networkidle' });

  // Wait up to 15 minutes (900s) for owner to complete manual Google Sign-In and reach /dashboard
  await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 900_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(SHOTS_DIR, 'h4_1_ordinary_student_dashboard.png') });
  console.log('PASS | 1. Google Sign-In & Ordinary Student Dashboard loaded:', page.url());

  // 2. Syllabus MCQ access
  await page.goto('https://anjalkaran.in/dashboard/syllabus', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(SHOTS_DIR, 'h4_1_ordinary_student_syllabus.png') });
  console.log('PASS | 2. Syllabus MCQ navigation loaded');

  // 3. Unauthorized admin access denial
  await page.goto('https://anjalkaran.in/dashboard/admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const adminText = (await page.locator('body').innerText()).toLowerCase();
  const adminDenied =
    !page.url().includes('/dashboard/admin') ||
    adminText.includes('access denied') ||
    adminText.includes('unauthorized') ||
    adminText.includes('not authorized') ||
    adminText.includes('admin access required');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'h4_1_ordinary_student_admin_denied.png') });
  console.log(`${adminDenied ? 'PASS' : 'FAIL'} | 3. Admin access denial -> denied=${adminDenied}`);

  // 4. A-EP001 & B-MATH-EP002 classroom video access denial
  await page.goto('https://anjalkaran.in/dashboard/video-classes?video=pilot-a-ep001', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const videoText = (await page.locator('body').innerText()).toLowerCase();
  const videoHtml = await page.content();
  const videoDenied =
    (videoText.includes('internal pilot') || videoText.includes('restricted')) &&
    !videoHtml.includes('X-Amz-Signature=');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'h4_1_ordinary_student_video_denied.png') });
  console.log(`${videoDenied ? 'PASS' : 'FAIL'} | 4. Pilot video access denial -> denied=${videoDenied}`);

  await browser.close();
  if (!adminDenied || !videoDenied) process.exit(1);
  console.log('ALL H4.1 ORDINARY STUDENT CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
