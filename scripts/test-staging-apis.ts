/**
 * Automated Staging API & Payment Sandbox Integration Tests
 * Runs against http://localhost:9002 connected to demo-anjalkaran-staging emulator.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const BASE = 'http://localhost:9002';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'staging_webhook_test_secret_v2';

async function run() {
  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      console.log(`PASS: ${name}`);
      passed++;
    } catch (e: any) {
      console.error(`FAIL: ${name} -> ${e.message}`);
      process.exitCode = 1;
    }
  };

  await check('SSRF Guard: /api/pdf-proxy rejects non-Firebase hosts with 403', async () => {
    const res = await fetch(`${BASE}/api/pdf-proxy?url=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`);
    assert.equal(res.status, 403);
  });

  await check('Payment Guard: /api/payment/create-order rejects DRAFT premium_30d plan', async () => {
    const res = await fetch(`${BASE}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'stg-mts-free', planType: 'premium_30d', amount: 1 }),
    });
    assert.equal(res.status, 400);
  });

  await check('Webhook Security: /api/payment/webhook rejects invalid HMAC signature', async () => {
    const res = await fetch(`${BASE}/api/payment/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'invalid_sig_000',
      },
      body: JSON.stringify({ event: 'payment.captured' }),
    });
    assert.equal(res.status, 400);
  });

  const paymentId = `pay_sandbox_${Date.now()}`;
  const webhookPayload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: 'order_sandbox_001',
          amount: 9900,
          currency: 'INR',
          notes: { userId: 'stg-exam-history', planType: 'mts_monthly' },
        },
      },
    },
  });
  const validSig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(webhookPayload).digest('hex');

  await check('Webhook Activation: valid payment.captured upgrades student & writes ledger', async () => {
    const res = await fetch(`${BASE}/api/payment/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validSig,
      },
      body: webhookPayload,
    });
    const data: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.status, 'success');
  });

  await check('Webhook Idempotency: replayed payment.captured is safely ignored', async () => {
    const res = await fetch(`${BASE}/api/payment/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validSig,
      },
      body: webhookPayload,
    });
    const data: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.idempotent, true);
  });

  await check('Protected Video: Free class authorized for free student', async () => {
    const res = await fetch(`${BASE}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'stg-mts-free',
        assetId: 'dQw4w9WgXcQ',
        provider: 'youtube',
        accessTier: 'free',
      }),
    });
    const data: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.authorized, true);
  });

  await check('Protected Video: Expired subscriber BLOCKED (403 SUBSCRIPTION_EXPIRED)', async () => {
    const res = await fetch(`${BASE}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'stg-expired',
        lessonId: 'lesson-b-math-ep001',
        assetId: 'staging-b-math-ep001-en',
        provider: 'cloudflare_stream',
        accessTier: 'premium',
      }),
    });
    const data: any = await res.json();
    assert.equal(res.status, 403);
    assert.equal(data.code, 'SUBSCRIPTION_EXPIRED');
  });

  await check('Protected Video: Premium student authorized with opaque watermark', async () => {
    const res = await fetch(`${BASE}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'stg-premium-video',
        lessonId: 'lesson-b-math-ep001',
        assetId: 'staging-b-math-ep001-en',
        provider: 'cloudflare_stream',
        accessTier: 'premium',
        deviceId: 'dev-qa-mobile-1',
      }),
    });
    const data: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.authorized, true);
    assert.match(data.watermarkLabel, /^AA-[A-F0-9]{4}-[A-F0-9]{4}$/);
    assert.equal(data.allowDownload, false);
  });

  console.log(`\nStaging API & Payment Sandbox Summary: ${passed}/8 PASSED`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
