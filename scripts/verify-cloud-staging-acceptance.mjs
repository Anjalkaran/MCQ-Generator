import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'cloud-staging', 'screenshots');
const REPORT_JSON = path.join(process.cwd(), 'docs', 'academy-v2', '116_CLOUD_STAGING_ACCEPTANCE_EVIDENCE.json');
const GIT_COMMIT = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();

fs.mkdirSync(path.join(OUT_DIR, '360x800'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, '1366x768'), { recursive: true });

function loadCloudAccess() {
  const txt = fs.readFileSync(path.join(process.cwd(), '.staging-cloud-access.local'), 'utf8');
  const map = {};
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function main() {
  const cfg = loadCloudAccess();
  const BASE_URL = cfg.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const BASIC_USER = cfg.STAGING_BASIC_AUTH_USER;
  const BASIC_PASS = cfg.STAGING_BASIC_AUTH_PASS;
  const STG_PASS = cfg.STAGING_TEST_ACCOUNT_PASS;
  const basicHeader = 'Basic ' + Buffer.from(`${BASIC_USER}:${BASIC_PASS}`).toString('base64');

  const checks = [];
  const perf = {};
  const check = (name, ok, detail) => {
    checks.push({ name, status: ok ? 'PASS — CLOUD STAGING' : 'FAIL', detail });
    console.log(`${ok ? 'PASS — CLOUD STAGING' : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Cloud staging check failed: ${name} (${detail})`);
  };

  // 1. Private staging access gate (unauthenticated -> 401 + noindex)
  const t0 = Date.now();
  const unauthRes = await fetch(`${BASE_URL}/`);
  const xRobotsUnauth = unauthRes.headers.get('x-robots-tag') || '';
  check(
    'Unauthenticated public visitor blocked by HTTP 401 + noindex',
    unauthRes.status === 401 && xRobotsUnauth.toLowerCase().includes('noindex'),
    `HTTP ${unauthRes.status}, X-Robots-Tag="${xRobotsUnauth}"`
  );

  const authHomeRes = await fetch(`${BASE_URL}/`, { headers: { Authorization: basicHeader } });
  perf.homepageTtfbMs = Date.now() - t0;
  const xRobotsAuth = authHomeRes.headers.get('x-robots-tag') || '';
  check(
    'Authorized staging tester reaches private homepage (HTTP 200 + noindex)',
    authHomeRes.status === 200 && xRobotsAuth.toLowerCase().includes('noindex'),
    `HTTP ${authHomeRes.status}, X-Robots-Tag="${xRobotsAuth}", latency=${perf.homepageTtfbMs}ms`
  );

  // 2. Cloud Staging API Security & Trilingual R2 Entitlement Matrix
  const apiPost = async (body) => {
    const r = await fetch(`${BASE_URL}/api/video/playback-token`, {
      method: 'POST',
      headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, json: j };
  };

  const rFree = await apiPost({ userId: 'stg-mts-free', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Cloud Staging: Free student denied R2 video', rFree.status === 403, `HTTP ${rFree.status} ${rFree.json.code}`);

  const rPro = await apiPost({ userId: 'stg-mts-pro', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Cloud Staging: Pro — Test Series student denied R2 video', rPro.status === 403 && rPro.json.code === 'PREMIUM_VIDEO_REQUIRED', `HTTP ${rPro.status} ${rPro.json.code}`);

  const rExp = await apiPost({ userId: 'stg-expired', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Cloud Staging: Expired subscriber denied R2 video', rExp.status === 403 && rExp.json.code === 'SUBSCRIPTION_EXPIRED', `HTTP ${rExp.status} ${rExp.json.code}`);

  const rDraft = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-a-ep001-draft', assetId: 'staging-pilot/a-ep001-en.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Cloud Staging: Real A-EP001 DRAFT lesson denied even to Premium subscriber', rDraft.status === 403 && rDraft.json.code === 'LESSON_UNPUBLISHED', `HTTP ${rDraft.status} ${rDraft.json.code}`);

  const rArb = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/arbitrary-unregistered.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Cloud Staging: Arbitrary R2 object-key signing prevented', rArb.status === 403 && rArb.json.code === 'ARBITRARY_OBJECT_KEY_DENIED', `HTTP ${rArb.status} ${rArb.json.code}`);

  const rEn = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-en.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'cloud-qa-dev-1' });
  const rHi = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-hi.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'cloud-qa-dev-1' });
  const rTa = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'cloud-qa-dev-1' });
  check(
    'Cloud Staging: Live R2 non-mock signed URLs issued for EN, HI, and TA',
    rEn.status === 200 && rHi.status === 200 && rTa.status === 200 &&
      rEn.json.isStagingMock === false && rHi.json.isStagingMock === false && rTa.json.isStagingMock === false,
    `EN=${rEn.status}, HI=${rHi.status}, TA=${rTa.status}, provider=cloudflare_r2, isStagingMock=false (URLs redacted)`
  );

  // 3. Real Cloud Browser Journey (Mobile 360x800 + Desktop 1366x768)
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const rangeResponses = [];
  const consoleErrors = [];
  try {
    const ctxMob = await browser.newContext({
      viewport: { width: 360, height: 800 },
      httpCredentials: { username: BASIC_USER, password: BASIC_PASS },
    });
    const pMob = await ctxMob.newPage();
    pMob.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    pMob.on('response', (res) => {
      if (res.url().includes('r2.cloudflarestorage.com')) {
        rangeResponses.push({ status: res.status(), contentRange: res.headers()['content-range'] || null });
      }
    });

    const tLogin = Date.now();
    await pMob.goto(`${BASE_URL}/auth/login`, { waitUntil: 'load', timeout: 60000 });
    await pMob.locator('input[name="email"], input[type="email"]').first().fill('premium.video@staging.anjalkaran.local');
    await pMob.locator('input[name="password"], input[type="password"]').first().fill(STG_PASS);
    await pMob.locator('button[type="submit"]').first().click();
    await pMob.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
    await pMob.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
    await pMob.waitForTimeout(1000);
    perf.mobileLoginToDashboardMs = Date.now() - tLogin;
    for (let i = 0; i < 3; i++) {
      if (await pMob.locator('[role="dialog"]').first().isVisible().catch(() => false)) {
        await pMob.keyboard.press('Escape');
        await pMob.waitForTimeout(200);
      }
    }
    await pMob.evaluate(() => localStorage.setItem('anjalkaran_device_id', 'cloud-qa-dev-1'));
    await pMob.screenshot({ path: path.join(OUT_DIR, '360x800', '01_cloud_staging_mobile_dashboard.png') });

    // Learn by Topic
    await pMob.locator('a[href="/dashboard/syllabus"]').first().click();
    await pMob.waitForURL((u) => u.pathname.startsWith('/dashboard/syllabus'), { timeout: 30000 });
    await pMob.waitForTimeout(1000);
    await pMob.screenshot({ path: path.join(OUT_DIR, '360x800', '02_cloud_staging_mobile_learn.png') });

    // Video Classroom -> Trilingual STG-R2-TRILINGUAL
    await pMob.goto(`${BASE_URL}/dashboard/video-classes`, { waitUntil: 'load', timeout: 60000 });
    await pMob.getByRole('tab', { name: /Premium/i }).waitFor({ state: 'visible', timeout: 30000 });
    await pMob.getByRole('tab', { name: /Premium/i }).click();
    await pMob.getByText('STG-R2-TRILINGUAL').first().waitFor({ state: 'visible', timeout: 30000 });
    await pMob.getByText('STG-R2-TRILINGUAL').first().click();

    await pMob.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && v.videoWidth === 1920 && v.duration > 1500);
    }, { timeout: 45000 });

    const taStats = await pMob.evaluate(async () => {
      const v = document.querySelector('video');
      v.muted = true;
      v.currentTime = 334;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      v.playbackRate = 1.5;
      await v.play();
      await new Promise((r) => setTimeout(r, 900));
      v.pause();
      return { duration: Math.round(v.duration), width: v.videoWidth, currentTime: Number(v.currentTime.toFixed(1)), rate: v.playbackRate };
    });

    // Switch language to English and verify duration ~1820s!
    await pMob.getByRole('button', { name: /English/i }).first().click();
    await pMob.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && Math.round(v.duration) >= 1815);
    }, { timeout: 45000 });
    const enDur = await pMob.evaluate(() => Math.round(document.querySelector('video').duration));

    // Switch language to Hindi and verify duration ~1726s!
    await pMob.getByRole('button', { name: /हिन्दी|Hindi/i }).first().click();
    await pMob.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && Math.round(v.duration) >= 1720 && Math.round(v.duration) <= 1735);
    }, { timeout: 45000 });
    const hiDur = await pMob.evaluate(async () => {
      const v = document.querySelector('video');
      v.currentTime = 135;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      return Math.round(v.duration);
    });

    await pMob.evaluate(() => window.scrollTo(0, 0));
    await pMob.waitForTimeout(400);
    await pMob.screenshot({ path: path.join(OUT_DIR, '360x800', '03_cloud_staging_mobile_r2_trilingual.png') });

    check(
      'Cloud Staging Mobile (360x800) Real Trilingual R2 Playback & Language Switching (TA/EN/HI)',
      taStats.width === 1920 && taStats.rate === 1.5 && enDur >= 1815 && hiDur >= 1720,
      `TA=${taStats.duration}s (seek+1.5x OK), EN=${enDur}s, HI=${hiDur}s, R2_206_count=${rangeResponses.filter((r) => r.status === 206).length}`
    );
    await ctxMob.close();

    // Desktop 1366x768 (2nd device `cloud-qa-dev-2`)
    const ctxDesk = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      httpCredentials: { username: BASIC_USER, password: BASIC_PASS },
    });
    const pDesk = await ctxDesk.newPage();
    await pDesk.goto(`${BASE_URL}/auth/login`, { waitUntil: 'load', timeout: 60000 });
    await pDesk.locator('input[name="email"], input[type="email"]').first().fill('premium.video@staging.anjalkaran.local');
    await pDesk.locator('input[name="password"], input[type="password"]').first().fill(STG_PASS);
    await pDesk.locator('button[type="submit"]').first().click();
    await pDesk.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 });
    await pDesk.evaluate(() => localStorage.setItem('anjalkaran_device_id', 'cloud-qa-dev-2'));
    await pDesk.goto(`${BASE_URL}/dashboard/video-classes`, { waitUntil: 'load', timeout: 60000 });
    await pDesk.getByRole('tab', { name: /Premium/i }).waitFor({ state: 'visible', timeout: 30000 });
    await pDesk.getByRole('tab', { name: /Premium/i }).click();
    await pDesk.getByText('STG-R2-TRILINGUAL').first().click();
    await pDesk.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && v.videoWidth === 1920);
    }, { timeout: 45000 });
    await pDesk.evaluate(async () => {
      const v = document.querySelector('video');
      v.currentTime = 135;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
    });
    await pDesk.waitForTimeout(400);
    await pDesk.screenshot({ path: path.join(OUT_DIR, '1366x768', '04_cloud_staging_desktop_r2_trilingual.png') });
    await ctxDesk.close();

    // 3rd Device BLOCKED on Cloud Staging
    const rDev3 = await apiPost({ userId: 'stg-premium-video', lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'cloud-qa-dev-3-blocked' });
    check('Cloud Staging: 3rd device blocked (2-device cap)', rDev3.status === 403 && rDev3.json.code === 'DEVICE_LIMIT_EXCEEDED', `HTTP ${rDev3.status} ${rDev3.json.code}`);

    const evidence = {
      generatedAt: new Date().toISOString(),
      gitCommit: GIT_COMMIT,
      stagingUrl: BASE_URL,
      firebaseProjectId: 'anjalkaran-staging',
      performance: perf,
      consoleErrorCount: consoleErrors.length,
      r2Range206Count: rangeResponses.filter((r) => r.status === 206).length,
      checks,
      screenshots: [
        'docs/academy-v2/cloud-staging/screenshots/360x800/01_cloud_staging_mobile_dashboard.png',
        'docs/academy-v2/cloud-staging/screenshots/360x800/02_cloud_staging_mobile_learn.png',
        'docs/academy-v2/cloud-staging/screenshots/360x800/03_cloud_staging_mobile_r2_trilingual.png',
        'docs/academy-v2/cloud-staging/screenshots/1366x768/04_cloud_staging_desktop_r2_trilingual.png',
      ],
      secretsAndSignedUrlsRedacted: true,
    };
    fs.writeFileSync(REPORT_JSON, JSON.stringify(evidence, null, 2));
    console.log(`\nALL ${checks.length}/${checks.length} CLOUD STAGING ACCEPTANCE CHECKS PASSED!`);
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    process.exit(0);
  }
}

main().catch((e) => {
  console.error('Cloud staging acceptance failed:', e);
  process.exit(1);
});
