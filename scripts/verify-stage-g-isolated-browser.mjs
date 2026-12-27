/**
 * Stage G Isolated Browser Verification (Playwright-Core, fresh incognito context).
 * Does NOT touch any existing user browser profile/session.
 *
 * Verifies:
 *   1. Unauthenticated /dashboard/video-classes fails closed (no lessons/signed URLs exposed).
 *   2. All 8 approved viewports (320, 360, 375, 390, 412, 768, 1024, 1366) on / and /book-request have 0px overflow.
 *   3. Captures sanitised desktop & mobile screenshots.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const VIEWPORTS = [
  { name: '320x640', width: 320, height: 640 },
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1366x768', width: 1366, height: 768 },
];

const SHOTS_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function launchBrowser() {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch {
      // try next channel
    }
  }
  return await chromium.launch({ headless: true });
}

async function main() {
  const browser = await launchBrowser();
  const report = {
    timestamp: new Date().toISOString(),
    unauthenticatedVideoClasses: null,
    viewportChecks: [],
  };

  try {
    // 1. Isolated unauthenticated check on /dashboard/video-classes
    const unauthCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await unauthCtx.newPage();
    let pilotStatusHttp = null;
    page.on('response', (res) => {
      if (res.url().includes('/api/cutover/pilot-status')) {
        pilotStatusHttp = res.status();
      }
    });
    await page.goto('https://anjalkaran.in/dashboard/video-classes', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1500);
    const bodyText = (await page.locator('body').innerText()).trim();
    const html = await page.content();
    const hasRestrictedNotice =
      bodyText.includes('Internal Pilot') ||
      bodyText.includes('Authentication') ||
      bodyText.includes('Sign in') ||
      page.url().includes('/auth/login');
    const leakedSignedUrl = html.includes('X-Amz-Signature=');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'stage_g_unauth_video_classes_denied.png'), fullPage: true });
    report.unauthenticatedVideoClasses = {
      url: page.url(),
      pilotStatusHttp,
      hasRestrictedNotice,
      leakedSignedUrl,
      status: hasRestrictedNotice && !leakedSignedUrl ? 'PASS' : 'FAIL',
    };
    console.log(
      `${report.unauthenticatedVideoClasses.status} | unauthenticated /dashboard/video-classes -> pilotStatus=${pilotStatusHttp}, restricted=${hasRestrictedNotice}, leakedSignedUrl=${leakedSignedUrl}`
    );
    await unauthCtx.close();

    // 2. All 8 viewports on / and /book-request
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const p = await ctx.newPage();
      for (const route of ['/', '/book-request']) {
        await p.goto(`https://anjalkaran.in${route}`, { waitUntil: 'networkidle', timeout: 30000 });
        const metrics = await p.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        const ok = metrics.scrollWidth <= metrics.innerWidth;
        report.viewportChecks.push({ route, viewport: vp.name, ...metrics, status: ok ? 'PASS' : 'FAIL' });
        console.log(`${ok ? 'PASS' : 'FAIL'} | ${route} @ ${vp.name}: scrollWidth=${metrics.scrollWidth} <= innerWidth=${metrics.innerWidth}`);
        if (vp.name === '1366x768' && route === '/') {
          await p.screenshot({ path: path.join(SHOTS_DIR, 'stage_g_home_desktop_1366.png') });
        }
        if (vp.name === '360x800' && route === '/book-request') {
          await p.screenshot({ path: path.join(SHOTS_DIR, 'stage_g_book_request_mobile_360.png') });
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  const outJson = path.join(process.cwd(), 'docs', 'academy-v2', 'ANJALKARAN_STAGE_G_ISOLATED_BROWSER_EVIDENCE.json');
  fs.writeFileSync(outJson, JSON.stringify(report, null, 2));
  const allOk =
    report.unauthenticatedVideoClasses?.status === 'PASS' &&
    report.viewportChecks.every((v) => v.status === 'PASS');
  console.log(`\nISOLATED BROWSER VERIFICATION: ${allOk ? 'ALL PASS' : 'FAILED'}`);
  if (!allOk) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
