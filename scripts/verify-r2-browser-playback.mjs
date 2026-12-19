/**
 * ANJALKARAN ACADEMY 2.0 — REAL CLOUDFLARE R2 BROWSER PLAYBACK, SEEKING,
 * HTTP RANGE, SIGNED URL RENEWAL, ENTITLEMENT & 2-DEVICE ACCEPTANCE SUITE
 *
 * NEVER logs or saves credentials or complete signed URLs!
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const BASE_URL = 'http://localhost:9002';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080';
const PROJECT_ID = 'demo-anjalkaran-staging';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const OUT_DIR = path.join(DOCS_DIR, 'r2-pilot', 'screenshots');
const REPORT_JSON = path.join(DOCS_DIR, '111_R2_PLAYBACK_ACCEPTANCE_EVIDENCE.json');
const GIT_COMMIT = execSync('git rev-parse --short HEAD').toString().trim();

fs.mkdirSync(path.join(OUT_DIR, '360x800'), { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, '1366x768'), { recursive: true });

function getStagingPassword() {
  const raw = fs.readFileSync(path.join(process.cwd(), '.staging-credentials.local'), 'utf8');
  const m = raw.match(/^SHARED_STAGING_PASSWORD=(.+)$/m);
  if (!m) throw new Error('Missing SHARED_STAGING_PASSWORD');
  return m[1].trim();
}

async function seedPilotLesson() {
  // Seed a SEPARATE staging test lesson (`lesson-r2-pilot-ta`) pointing to `staging-pilot/a-ep001-ta.mp4`.
  // Real A-EP001 remains strictly DRAFT!
  const adminHeaders = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
  const chapters = [
    { id: 'CH01', label: '01. Classroom Introduction & Syllabus Applicability', seconds: 0 },
    { id: 'CH02', label: '02. Statutory Framework — Post Office Act 2023 & Rules 2024', seconds: 68 },
    { id: 'CH03', label: '03. Apex Body — Postal Services Board (Chairman + 7 Members)', seconds: 129 },
    { id: 'CH04', label: '04. 23 Territorial Postal Circles & APS Base Circle', seconds: 197 },
    { id: 'CH05', label: '05. Connected Field Hierarchy — Regions, Divisions & Sub-Divisions', seconds: 238 },
    { id: 'CH06', label: '06. Post Office Classification — GPO, HO, SO & BO', seconds: 300 },
    { id: 'CH07', label: '07. Administrative Control vs Accounting Relationship (BO)', seconds: 334 },
    { id: 'CH08', label: '08. Verified Memory Shortcuts & High-Frequency Exam Traps', seconds: 372 },
    { id: 'CH09', label: '09. 20 Examination Model Questions (10s Countdown + Elimination)', seconds: 398 },
    { id: 'CH10', label: '10. Complete Rapid Revision & Mastery Challenge', seconds: 1568 },
  ];

  const docBody = {
    fields: {
      id: { stringValue: 'lesson-r2-pilot-ta' },
      episodeId: { stringValue: 'PILOT-R2-TA' },
      title: { stringValue: 'Staging R2 Pilot — Department of Posts Organisation (Tamil)' },
      description: { stringValue: 'Isolated staging R2 pilot test lesson (real A-EP001 remains DRAFT).' },
      subjectName: { stringValue: 'Post Office Guide Part I' },
      topicId: { stringValue: 'MTS-PA-S1-T1' },
      topicName: { stringValue: 'Organization of the Department' },
      accessTier: { stringValue: 'premium' },
      status: { stringValue: 'PUBLISHED' },
      examCategories: {
        arrayValue: {
          values: [{ stringValue: 'MTS' }, { stringValue: 'POSTMAN' }, { stringValue: 'PA' }],
        },
      },
      variants: {
        mapValue: {
          fields: {
            Tamil: {
              mapValue: {
                fields: {
                  language: { stringValue: 'Tamil' },
                  provider: { stringValue: 'cloudflare_r2' },
                  providerAssetId: { stringValue: 'staging-pilot/a-ep001-ta.mp4' },
                  durationSeconds: { integerValue: '1621' },
                  status: { stringValue: 'PUBLISHED' },
                  chapters: {
                    arrayValue: {
                      values: chapters.map((c) => ({
                        mapValue: {
                          fields: {
                            id: { stringValue: c.id },
                            label: { stringValue: c.label },
                            seconds: { integerValue: String(c.seconds) },
                          },
                        },
                      })),
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };

  const res = await fetch(
    `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/lessons?documentId=lesson-r2-pilot-ta`,
    { method: 'POST', headers: adminHeaders, body: JSON.stringify(docBody) }
  );
  if (!res.ok && res.status !== 409) {
    throw new Error(`Failed to seed pilot lesson: HTTP ${res.status}`);
  }

  // Also seed an explicit DRAFT lesson (mirrors A-EP001 DRAFT restriction)
  const draftDocBody = {
    fields: {
      ...docBody.fields,
      episodeId: { stringValue: 'A-EP001-DRAFT-CHECK' },
      title: { stringValue: 'A-EP001 Draft Restriction Check (Unpublished)' },
      status: { stringValue: 'DRAFT' },
    },
  };
  await fetch(
    `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/lessons?documentId=lesson-draft-unpublished`,
    { method: 'POST', headers: adminHeaders, body: JSON.stringify(draftDocBody) }
  );
}

async function loginAs(page, email, password) {
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'load', timeout: 120000 });
  await page.locator('input[name="email"], input[type="email"]').first().fill(email);
  await page.locator('input[name="password"], input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 120000 });
  await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(700);
  for (let i = 0; i < 3; i++) {
    if (await page.locator('[role="dialog"]').first().isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }
  }
}

async function main() {
  await seedPilotLesson();
  const password = getStagingPassword();
  const checks = [];
  const check = (name, ok, detail) => {
    checks.push({ name, status: ok ? 'PASS — LIVE R2' : 'FAIL', detail });
    console.log(`${ok ? 'PASS — LIVE R2' : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Failed: ${name} (${detail})`);
  };

  // 1. Live R2 Entitlement & 2-Device API checks on `lesson-r2-pilot-ta`
  const rFree = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-mts-free', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' }),
  });
  check('Free student denied R2 pilot video', rFree.status === 403, `HTTP ${rFree.status}`);

  const rPro = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-mts-pro', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' }),
  });
  const jPro = await rPro.json();
  check('Pro — Test Series student denied R2 pilot video', rPro.status === 403 && jPro.code === 'PREMIUM_VIDEO_REQUIRED', `HTTP ${rPro.status} ${jPro.code}`);

  const rExp = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-expired', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' }),
  });
  const jExp = await rExp.json();
  check('Expired subscriber denied R2 pilot video', rExp.status === 403 && jExp.code === 'SUBSCRIPTION_EXPIRED', `HTTP ${rExp.status} ${jExp.code}`);

  // Unpublished/DRAFT lesson check (even Premium subscriber cannot play DRAFT lesson)
  const rDraft = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-premium-video', lessonId: 'lesson-draft-unpublished', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' }),
  });
  const jDraft = await rDraft.json();
  check('Unpublished DRAFT lesson denied even to Premium subscriber', rDraft.status === 403 && jDraft.code === 'LESSON_UNPUBLISHED', `HTTP ${rDraft.status} ${jDraft.code}`);

  // Signed URL renewal check (same device gets fresh short-lived R2 URL with new expiresAt)
  const rTok1 = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'r2-qa-dev-1' }),
  });
  const jTok1 = await rTok1.json();
  await new Promise((r) => setTimeout(r, 1100));
  const rTok2 = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'r2-qa-dev-1' }),
  });
  const jTok2 = await rTok2.json();
  check(
    'Live R2 short-lived signed URL issued & renewed (non-mock)',
    rTok1.status === 200 && jTok1.isStagingMock === false && jTok1.provider === 'cloudflare_r2' && jTok2.expiresAt > jTok1.expiresAt,
    `provider=${jTok1.provider}, isStagingMock=${jTok1.isStagingMock}, renewed=${jTok2.expiresAt > jTok1.expiresAt} (URLs redacted)`
  );

  // 2. Real Browser HTML5 Video Playback, Range Requests, Seeking, Speed & Continue Watching (360x800 mobile + 1366x768 desktop)
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const rangeResponses = [];
  try {
    // 2A. Mobile 360x800 Real Playback
    const ctxMob = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const pMob = await ctxMob.newPage();
    pMob.on('response', (res) => {
      if (res.url().includes('r2.cloudflarestorage.com')) {
        rangeResponses.push({ status: res.status(), contentRange: res.headers()['content-range'] || null });
      }
    });

    await loginAs(pMob, 'premium.video@staging.anjalkaran.local', password);
    // Reuse r2-qa-dev-1 so we stay within the 2-device cap
    await pMob.evaluate(() => localStorage.setItem('anjalkaran_device_id', 'r2-qa-dev-1'));
    await pMob.locator('a[href="/dashboard/video-classes"]').first().click();
    await pMob.waitForURL((u) => u.pathname.startsWith('/dashboard/video-classes'), { timeout: 120000 });
    await pMob.getByRole('tab', { name: /Premium/i }).waitFor({ state: 'visible', timeout: 60000 });
    await pMob.getByRole('tab', { name: /Premium/i }).click();
    await pMob.getByText('PILOT-R2-TA').first().waitFor({ state: 'visible', timeout: 30000 });
    await pMob.getByText('PILOT-R2-TA').first().click();

    // Wait for real HTML5 <video> element to load metadata from live Cloudflare R2!
    const videoEl = pMob.locator('video').first();
    await videoEl.waitFor({ state: 'visible', timeout: 60000 });
    await pMob.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && v.duration > 1500 && v.videoWidth === 1920);
    }, { timeout: 60000 });

    // Seek to Chapter 7 (334s), play muted briefly, change speed to 1.5x, seek forward to 1568s, then back 10s
    const playbackStats = await pMob.evaluate(async () => {
      const v = document.querySelector('video');
      v.muted = true;
      v.currentTime = 334;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      const afterSeekCh7 = Math.round(v.currentTime);
      v.playbackRate = 1.5;
      await v.play();
      await new Promise((r) => setTimeout(r, 1200));
      const afterPlay = Number(v.currentTime.toFixed(2));
      v.pause();
      v.currentTime = 1568;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      const afterSeekCh10 = Math.round(v.currentTime);
      v.currentTime = 340;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      return {
        width: v.videoWidth,
        height: v.videoHeight,
        duration: Number(v.duration.toFixed(2)),
        afterSeekCh7,
        afterPlay,
        afterSeekCh10,
        playbackRate: v.playbackRate,
        readyState: v.readyState,
      };
    });

    check(
      'Real Mobile (360x800) HTML5 Playback, Seeking & Speed on Live R2 MP4',
      playbackStats.width === 1920 &&
        playbackStats.height === 1080 &&
        playbackStats.afterSeekCh7 === 334 &&
        playbackStats.afterPlay > 334 &&
        playbackStats.afterSeekCh10 === 1568 &&
        playbackStats.playbackRate === 1.5,
      JSON.stringify(playbackStats)
    );

    const has206 = rangeResponses.some((r) => r.status === 206);
    check(
      'Browser received real HTTP 206 Partial Content Range responses from R2',
      has206,
      `totalR2Responses=${rangeResponses.length}, range206Count=${rangeResponses.filter((r) => r.status === 206).length}`
    );

    await pMob.evaluate(() => window.scrollTo(0, 0));
    await pMob.waitForTimeout(400);
    await pMob.screenshot({ path: path.join(OUT_DIR, '360x800', '01_r2_live_mobile_playback.png') });

    // Verify Continue Watching persistence in localStorage
    const savedProg = await pMob.evaluate(() => JSON.parse(localStorage.getItem('anjalkaran_vprog_lesson-r2-pilot-ta') || 'null'));
    check('Continue Watching progress persisted locally', Boolean(savedProg && savedProg.seconds >= 300), JSON.stringify(savedProg));
    await ctxMob.close();

    // 2B. Desktop 1366x768 Playback Screenshot (using 2nd allowed device `r2-qa-dev-2`)
    const ctxDesk = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const pDesk = await ctxDesk.newPage();
    await loginAs(pDesk, 'premium.video@staging.anjalkaran.local', password);
    await pDesk.evaluate(() => localStorage.setItem('anjalkaran_device_id', 'r2-qa-dev-2'));
    await pDesk.locator('a[href="/dashboard/video-classes"]').first().click();
    await pDesk.waitForURL((u) => u.pathname.startsWith('/dashboard/video-classes'), { timeout: 60000 });
    await pDesk.getByRole('tab', { name: /Premium/i }).waitFor({ state: 'visible', timeout: 60000 });
    await pDesk.getByRole('tab', { name: /Premium/i }).click();
    await pDesk.getByText('PILOT-R2-TA').first().click();
    await pDesk.waitForFunction(() => {
      const v = document.querySelector('video');
      return Boolean(v && v.readyState >= 2 && v.videoWidth === 1920);
    }, { timeout: 60000 });
    await pDesk.evaluate(async () => {
      const v = document.querySelector('video');
      v.currentTime = 135;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
    });
    await pDesk.waitForTimeout(400);
    await pDesk.screenshot({ path: path.join(OUT_DIR, '1366x768', '02_r2_live_desktop_playback.png') });
    await ctxDesk.close();

    // 2C. Verify 3rd Device BLOCKED on live R2 lesson!
    const rDev3 = await fetch(`${BASE_URL}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'r2-qa-dev-3-blocked' }),
    });
    const jDev3 = await rDev3.json();
    check('3rd Device BLOCKED on live R2 pilot lesson (2-device policy)', rDev3.status === 403 && jDev3.code === 'DEVICE_LIMIT_EXCEEDED', `HTTP ${rDev3.status} ${jDev3.code}`);

    const evidence = {
      generatedAt: new Date().toISOString(),
      gitCommit: GIT_COMMIT,
      pilotLessonId: 'lesson-r2-pilot-ta',
      pilotObjectKey: 'staging-pilot/a-ep001-ta.mp4',
      realAEp001StatusPreserved: 'DRAFT (PENDING_FINAL_OWNER_PUBLICATION_APPROVAL)',
      checks,
      screenshots: [
        'docs/academy-v2/r2-pilot/screenshots/360x800/01_r2_live_mobile_playback.png',
        'docs/academy-v2/r2-pilot/screenshots/1366x768/02_r2_live_desktop_playback.png',
      ],
      secretsAndSignedUrlsRedacted: true,
    };
    fs.writeFileSync(REPORT_JSON, JSON.stringify(evidence, null, 2));
    console.log(`\nLIVE R2 BROWSER PLAYBACK ACCEPTANCE COMPLETE (${checks.length}/${checks.length} PASS).`);
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    process.exit(0);
  }
}

main().catch((e) => {
  console.error('Live R2 browser playback test failed:', e);
  process.exit(1);
});
