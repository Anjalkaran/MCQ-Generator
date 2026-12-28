import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const PROJECT_ID = 'anjalkaran-staging';
const REPORT_JSON = path.join(process.cwd(), 'docs', 'academy-v2', '118_CLOUD_STAGING_RAZORPAY_TEST_EVIDENCE.json');
const GIT_COMMIT = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();

function loadEnvMap(file) {
  const map = {};
  for (const line of fs.readFileSync(path.join(process.cwd(), file), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function seedWebhookTestUser(uid) {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': PROJECT_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        uid: { stringValue: uid },
        email: { stringValue: 'rzp.webhook.test@staging.anjalkaran.local' },
        name: { stringValue: 'Razorpay Staging Test Student' },
        isPro: { booleanValue: false },
        planTier: { stringValue: 'free' },
        subscribedCategory: { stringValue: 'MTS' },
        examCategory: { stringValue: 'MTS' },
        isStagingFixture: { booleanValue: true },
      },
    }),
  });
  if (!res.ok) throw new Error(`Seed webhook test user failed: HTTP ${res.status}`);
}

async function main() {
  const cloud = loadEnvMap('.staging-cloud-access.local');
  const rzp = loadEnvMap('.env.razorpay-test.local');
  const BASE_URL = cloud.STAGING_URL || 'https://anjalkaran-staging.web.app';
  const basicHeader = 'Basic ' + Buffer.from(`${cloud.STAGING_BASIC_AUTH_USER}:${cloud.STAGING_BASIC_AUTH_PASS}`).toString('base64');
  const whSecret = rzp.RAZORPAY_WEBHOOK_SECRET;

  const testUid = 'stg-rzp-webhook-test';
  await seedWebhookTestUser(testUid);

  const checks = [];
  const check = (name, category, ok, detail) => {
    checks.push({ name, status: ok ? category : 'FAIL', detail });
    console.log(`${ok ? category : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Check failed: ${name} (${detail})`);
  };

  // 1. Real Razorpay Test-Mode Order Creation (MTS Pro ₹99 + tampered client amount ignored)
  const rOrdPro = await fetch(`${BASE_URL}/api/payment/create-order`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: testUid, planType: 'mts_monthly', amount: 1 }),
  });
  const jOrdPro = await rOrdPro.json();
  check(
    'Real Razorpay Test Mode order created for MTS Pro (₹99 authoritative, client amount=1 ignored)',
    'PASS — LIVE RAZORPAY TEST API',
    rOrdPro.status === 200 && String(jOrdPro.id || '').startsWith('order_') && Number(jOrdPro.amount) === 9900 && jOrdPro.currency === 'INR',
    `orderId=${jOrdPro.id}, amountPaise=${jOrdPro.amount}, currency=${jOrdPro.currency}`
  );

  // 2. Real Razorpay Test-Mode Order Creation (Staging-only Premium 30d ₹199)
  const rOrdPrem = await fetch(`${BASE_URL}/api/payment/create-order`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: testUid, planType: 'premium_30d' }),
  });
  const jOrdPrem = await rOrdPrem.json();
  check(
    'Real Razorpay Test Mode order created for Staging Premium 30d (₹199)',
    'PASS — LIVE RAZORPAY TEST API',
    rOrdPrem.status === 200 && String(jOrdPrem.id || '').startsWith('order_') && Number(jOrdPrem.amount) === 19900,
    `orderId=${jOrdPrem.id}, amountPaise=${jOrdPrem.amount}`
  );

  // 3. Invalid Payment Signature rejected
  const rBadSig = await fetch(`${BASE_URL}/api/payment/verify`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      razorpay_order_id: jOrdPrem.id,
      razorpay_payment_id: 'pay_test_invalid_sig',
      razorpay_signature: 'deadbeef00000000000000000000000000000000000000000000000000000000',
      userId: testUid,
      planType: 'premium_30d',
    }),
  });
  const jBadSig = await rBadSig.json();
  check(
    'Invalid payment signature rejected on /api/payment/verify',
    'PASS — CLOUD STAGING',
    rBadSig.status === 400 && jBadSig.code === 'INVALID_PAYMENT_SIGNATURE',
    `HTTP ${rBadSig.status} ${jBadSig.code}`
  );

  // 4. Webhook reachability WITHOUT Basic Auth + missing/invalid signature rejected
  const rWhNoSig = await fetch(`${BASE_URL}/api/payment/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  check(
    'Webhook POST bypasses Basic Auth and rejects missing signature (HTTP 400)',
    'PASS — CLOUD STAGING',
    rWhNoSig.status === 400 && !rWhNoSig.headers.get('www-authenticate'),
    `HTTP ${rWhNoSig.status}, wwwAuth=${rWhNoSig.headers.get('www-authenticate')}`
  );

  const rWhBadSig = await fetch(`${BASE_URL}/api/payment/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'invalid_signature_value' },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  check(
    'Webhook rejects invalid HMAC signature (HTTP 401)',
    'PASS — CLOUD STAGING',
    rWhBadSig.status === 401,
    `HTTP ${rWhBadSig.status}`
  );

  const sendSignedWebhook = async (payloadObj) => {
    const raw = JSON.stringify(payloadObj);
    const sig = crypto.createHmac('sha256', whSecret).update(raw).digest('hex');
    const r = await fetch(`${BASE_URL}/api/payment/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': sig },
      body: raw,
    });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  };

  // 5. Signed `payment.failed` webhook -> recorded, NO entitlement granted
  const failPayId = `pay_stg_fail_${Date.now()}`;
  const rFail = await sendSignedWebhook({
    event: 'payment.failed',
    payload: { payment: { entity: { id: failPayId, order_id: jOrdPrem.id, amount: 19900, currency: 'INR', error_code: 'BAD_REQUEST_ERROR', notes: { userId: testUid, planType: 'premium_30d' } } } },
  });
  const rVidBefore = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: testUid, lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' }),
  });
  check(
    'Signed payment.failed webhook recorded without granting Premium video access',
    'PASS — CLOUD STAGING SIGNED WEBHOOK',
    rFail.status === 200 && rFail.json.status === 'recorded' && rVidBefore.status === 403,
    `webhook=HTTP ${rFail.status} (${rFail.json.status}), videoAccess=HTTP ${rVidBefore.status}`
  );

  // 6. Signed `payment.captured` webhook -> activates Premium + unlocks live R2 video!
  const capPayId = `pay_stg_cap_${Date.now()}`;
  const capPayload = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: capPayId, order_id: jOrdPrem.id, amount: 19900, currency: 'INR', status: 'captured', notes: { userId: testUid, planType: 'premium_30d' } } } },
  };
  const rCap1 = await sendSignedWebhook(capPayload);
  const rCapDup = await sendSignedWebhook(capPayload);
  check(
    'Signed payment.captured activates subscription & duplicate webhook is idempotent',
    'PASS — CLOUD STAGING SIGNED WEBHOOK',
    rCap1.status === 200 && rCap1.json.status === 'success' && rCapDup.status === 200 && rCapDup.json.idempotent === true,
    `first=HTTP ${rCap1.status}, duplicate=HTTP ${rCapDup.status} (idempotent=${rCapDup.json.idempotent})`
  );

  // 7. Live R2 Premium Video unlocked immediately after activation!
  const rVidAfter = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: testUid, lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'rzp-test-dev-1' }),
  });
  const jVidAfter = await rVidAfter.json();
  check(
    'Live Cloudflare R2 Premium video unlocked immediately after subscription activation',
    'PASS — CLOUD STAGING + LIVE R2',
    rVidAfter.status === 200 && jVidAfter.provider === 'cloudflare_r2' && jVidAfter.isStagingMock === false,
    `HTTP ${rVidAfter.status}, provider=${jVidAfter.provider}, isStagingMock=${jVidAfter.isStagingMock} (URL redacted)`
  );

  // 8. Signed `refund.created` webhook -> revokes entitlement & re-locks R2 video!
  const rRef = await sendSignedWebhook({
    event: 'refund.created',
    payload: { payment: { entity: { id: capPayId, notes: { userId: testUid } } }, refund: { entity: { id: `rfnd_stg_${Date.now()}`, payment_id: capPayId } } },
  });
  const rVidAfterRef = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { Authorization: basicHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: testUid, lessonId: 'lesson-r2-trilingual-staging', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'rzp-test-dev-1' }),
  });
  check(
    'Signed refund.created webhook revokes entitlement and re-locks R2 video',
    'PASS — CLOUD STAGING SIGNED WEBHOOK',
    rRef.status === 200 && rVidAfterRef.status === 403,
    `refund=HTTP ${rRef.status}, videoAfterRefund=HTTP ${rVidAfterRef.status}`
  );

  const evidence = {
    generatedAt: new Date().toISOString(),
    gitCommit: GIT_COMMIT,
    stagingUrl: BASE_URL,
    webhookUrl: `${BASE_URL}/api/payment/webhook`,
    requiredWebhookEvents: ['payment.captured', 'order.paid', 'payment.failed', 'refund.created'],
    pendingOwnerInteractiveVerification: [
      'Configure webhook URL + 4 events in Razorpay Test Mode Dashboard',
      'Perform interactive Razorpay Test Mode checkout (success, failure, cancellation) on https://anjalkaran-staging.web.app/dashboard/upgrade',
      'Verify live Razorpay-originated webhook delivery logs in Razorpay Test Mode Dashboard',
    ],
    checks,
    secretsAndSignedUrlsRedacted: true,
  };
  fs.writeFileSync(REPORT_JSON, JSON.stringify(evidence, null, 2));
  console.log(`\nALL ${checks.length}/${checks.length} CLOUD STAGING RAZORPAY TEST-MODE CHECKS PASSED!`);
}

main().catch((e) => {
  console.error('Razorpay cloud staging verification failed:', e);
  process.exit(1);
});
