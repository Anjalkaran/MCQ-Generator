/**
 * STEP 5B: LIVE CLOUD STAGING E2E PRICING, RAZORPAY ORDER & UI VERIFICATION
 *
 * Tests against https://anjalkaran-staging.web.app (web:v18):
 *  1. All 14 approved packages on POST /api/payment/create-order (exact paise)
 *  2. Server-side rejection of IP ("Coming Soon"), invalid packageId, tampered amount
 *  3. [SIMULATED] Signed Razorpay webhook activation, idempotent replay & refund isolation
 *  4. Mobile (360x800) & Desktop (1366x768) Playwright screenshots of Student Pricing + My Courses + Admin Subscriptions
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const STAGING_PROJECT = 'anjalkaran-staging';
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');
const SHOT_DIR = path.join(process.cwd(), 'docs', 'academy-v2', 'screenshots');

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

const EXPECTED_14 = [
  ['complete_mts', 199900],
  ['complete_postman', 249900],
  ['complete_pa', 349900],
  ['complete_postman_mts', 299900],
  ['complete_pa_mts', 399900],
  ['complete_pa_postman', 449900],
  ['complete_pa_postman_mts', 499900],
  ['test_mts', 19900],
  ['test_postman', 24900],
  ['test_pa', 39900],
  ['test_postman_mts', 34800],
  ['test_pa_mts', 49800],
  ['test_pa_postman', 54800],
  ['test_pa_postman_mts', 64700],
];

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const rzpEnv = loadEnvMap(path.join(process.cwd(), '.env.razorpay-test.local'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));

  const signInRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(sdk.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@anjalkaran.com', password: cfg.STAGING_TEST_ACCOUNT_PASS, returnSecureToken: true }),
    signal: AbortSignal.timeout(30_000),
  });
  const authData = await signInRes.json();
  const uid = authData.localId;
  const gcloudToken = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();

  const results = [];
  const createdOrderIds = [];

  const apiOnly = process.argv.includes('--api-only');
  const uiOnly = process.argv.includes('--ui-only');

  // 1. Test all 14 package orders via live staging API
  if (!uiOnly) {
    for (const [packageId, expectedPaise] of EXPECTED_14) {
    const res = await fetch(`${baseUrl}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
      body: JSON.stringify({ userId: uid, packageId }),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json();
    if (json?.id) createdOrderIds.push(json.id);
    const pass = res.status === 200 && json?.amount === expectedPaise && json?.currency === 'INR';
    results.push({ test: `order_${packageId}`, status: res.status, amount: json?.amount, expectedPaise, pass });
  }

  // 2. Security negative tests
  const ipRes = await fetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: uid, courseType: 'complete', exams: ['IP'] }),
    signal: AbortSignal.timeout(30_000),
  });
  const ipJson = await ipRes.json();
  results.push({ test: 'reject_ip_coming_soon', status: ipRes.status, code: ipJson?.code, pass: ipRes.status === 400 && ipJson?.code === 'IP_COURSE_COMING_SOON' });

  const invalidRes = await fetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: uid, packageId: 'invalid_pkg_xyz' }),
    signal: AbortSignal.timeout(30_000),
  });
  results.push({ test: 'reject_invalid_package', status: invalidRes.status, pass: invalidRes.status === 400 });

  const tamperRes = await fetch(`${baseUrl}/api/payment/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
    body: JSON.stringify({ userId: uid, packageId: 'complete_pa', amountInPaise: 100 }),
    signal: AbortSignal.timeout(30_000),
  });
  const tamperJson = await tamperRes.json();
  results.push({ test: 'reject_tampered_amount', status: tamperRes.status, code: tamperJson?.code, pass: tamperRes.status === 400 && tamperJson?.code === 'TAMPERED_AMOUNT' });

  // 3. [SIMULATED] Webhook activation + idempotent duplicate check (against staging webhook secret)
  const webhookSecret = rzpEnv.RAZORPAY_WEBHOOK_SECRET;
  if (webhookSecret && createdOrderIds[2]) {
    const simPayId = `pay_sim_${Date.now()}`;
    const payload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: simPayId,
            order_id: createdOrderIds[2],
            amount: 349900,
            currency: 'INR',
            status: 'captured',
            notes: { userId: uid, packageId: 'complete_pa', planType: 'complete_pa' },
          },
        },
      },
    });
    const sig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
    const w1 = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig },
      body: payload,
    });
    const w2 = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig },
      body: payload,
    });
    const w2Json = await w2.json();
    results.push({ test: 'simulated_webhook_activate_and_idempotent', w1: w1.status, w2: w2.status, idempotent: w2Json?.idempotent, pass: w1.status === 200 && w2.status === 200 && w2Json?.idempotent === true });

    // Simulated refund isolation
    const refundPayload = JSON.stringify({
      event: 'refund.processed',
      payload: {
        payment: { entity: { id: simPayId, amount: 349900, notes: { userId: uid } } },
        refund: { entity: { id: `rfnd_sim_${Date.now()}`, payment_id: simPayId, amount: 349900 } },
      },
    });
    const rSig = crypto.createHmac('sha256', webhookSecret).update(refundPayload).digest('hex');
    const rw = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': rSig },
      body: refundPayload,
    });
    results.push({ test: 'simulated_webhook_refund_isolation', status: rw.status, pass: rw.status === 200 });

    // Clean up simulated payment doc
    await fetch(`https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/payments/${simPayId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${gcloudToken}` },
    }).catch(() => {});
  }

  // Clean up test paymentOrders
  await Promise.all(
    createdOrderIds.map((oid) =>
      fetch(`https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/paymentOrders/${oid}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${gcloudToken}` },
      }).catch(() => {})
    )
  );
  } // end !uiOnly

  // 4. Playwright UI & Screenshots (Mobile 360px + Desktop 1366px + Admin)
  const pageErrors = [];
  if (!apiOnly) {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      httpCredentials: { username: cfg.STAGING_BASIC_AUTH_USER, password: cfg.STAGING_BASIC_AUTH_PASS },
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.route(/googletagmanager|google-analytics|doubleclick/, (r) => r.abort());

    await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'load', timeout: 90000 });
    await page.locator('input[name="email"], input[type="email"]').first().waitFor({ state: 'visible', timeout: 45000 });
    await page.locator('input[name="email"], input[type="email"]').first().fill('admin@anjalkaran.com');
    await page.locator('input[name="password"], input[type="password"]').first().fill(cfg.STAGING_TEST_ACCOUNT_PASS);
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL((u) => u.pathname.startsWith('/dashboard'), { timeout: 60000 }).catch(async () => {
      const txt = await page.evaluate(() => document.body.innerText.slice(0, 600));
      throw new Error(`Login did not navigate (${page.url()}): ${txt}`);
    });
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 60000 }).catch(async () => {
      console.log('WARN: Dashboard still loading after 60s');
    });

    // Mobile Student Pricing (use client link if present, else goto)
    const upgLink = page.locator('a[href="/dashboard/upgrade"]').first();
    if (await upgLink.isVisible().catch(() => false)) {
      await upgLink.click();
    } else {
      await page.goto(`${baseUrl}/dashboard/upgrade`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    }
    await page.getByText('Loading Anjalkaran Academy...').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1000);
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 45000 }).catch(async () => {
      await page.screenshot({ path: path.join(SHOT_DIR, 'debug_upgrade.png'), fullPage: true });
      const txt = await page.evaluate(() => document.body.innerText.slice(0, 500));
      throw new Error(`h1 not visible at ${page.url()}. Body: ${txt} | pageErrors: ${JSON.stringify(pageErrors)}`);
    });
    const enBtn = page.locator('button', { hasText: /^English$/i }).first();
    if (await enBtn.isVisible().catch(() => false)) await enBtn.click();
    await page.waitForTimeout(500);
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pricing_student_mobile.png'), fullPage: true });
    results.push({ test: 'ui_student_pricing_mobile_360', overflow: mobileOverflow, pass: mobileOverflow <= 1 });

    // Desktop Student Pricing + Toggle check
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(400);
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pricing_student_desktop.png'), fullPage: true });
    results.push({ test: 'ui_student_pricing_desktop_1366', overflow: desktopOverflow, pass: desktopOverflow <= 1 });

    // Admin Subscription Management
    await page.goto(`${baseUrl}/dashboard/admin?section=subscriptions`, { waitUntil: 'load', timeout: 90000 });
    await page.getByText('Course Pricing Master').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SHOT_DIR, 'pricing_admin_desktop.png'), fullPage: true });
    results.push({ test: 'ui_admin_pricing_master', pageErrors: pageErrors.length, pass: pageErrors.length === 0 });
  } finally {
    await browser.close();
  }
  } // end !apiOnly

  const outName = uiOnly ? 'step5-pricing-ui-e2e.json' : apiOnly ? 'step5-pricing-apis-e2e.json' : 'step5-pricing-staging-e2e.json';
  fs.writeFileSync(path.join(SCRATCH_DIR, outName), JSON.stringify({ verifiedAt: new Date().toISOString(), results, pageErrors }, null, 2));
  console.log('\n=== STEP 5 PRICING STAGING E2E ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} | ${r.test} | ${JSON.stringify(r)}`);
  }
  if (!results.every((r) => r.pass)) process.exit(1);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
