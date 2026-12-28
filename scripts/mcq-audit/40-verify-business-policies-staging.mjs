/**
 * STEP 5B: LIVE CLOUD STAGING UPGRADE, CREDIT SECURITY & PDF RECEIPT VERIFICATION
 *
 * Runs against https://anjalkaran-staging.web.app (web:v19) using synthetic staging users
 * and clearly labelled [SIMULATED] signed Razorpay webhook events.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const STAGING_PROJECT = 'anjalkaran-staging';
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

async function retryFetch(url, opts = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await fetch(url, opts);
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

function toFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) fields[k] = toFsVal(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function fsPatch(token, col, id, obj) {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFsVal(obj).mapValue.fields }),
      signal: AbortSignal.timeout(30_000),
    }
  );
  if (!res.ok) throw new Error(`PATCH ${col}/${id} failed: ${res.status}`);
}

async function fsGet(token, col, id) {
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${encodeURIComponent(id)}`,
    { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) }
  );
  if (!res.ok) return null;
  return res.json();
}

async function fsDel(token, col, id) {
  await fetch(
    `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${col}/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
  ).catch(() => {});
}

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const rzpEnv = loadEnvMap(path.join(process.cwd(), '.env.razorpay-test.local'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));
  const webhookSecret = rzpEnv.RAZORPAY_WEBHOOK_SECRET;

  // Use synthetic student account (or admin for token, plus synthetic user doc override? No, use a dedicated synthetic student!)
  const signInRes = await retryFetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(sdk.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cfg.STAGING_FREE_EMAIL || 'mts.free@staging.anjalkaran.local', password: cfg.STAGING_TEST_ACCOUNT_PASS, returnSecureToken: true }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!signInRes.ok) throw new Error(`Student signIn failed: ${signInRes.status}`);
  const authData = await signInRes.json();
  const uid = authData.localId;
  const idToken = authData.idToken;
  const gcloudToken = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();

  // Save original student doc to restore cleanly in finally
  const origUserSnap = await fsGet(gcloudToken, 'users', uid);
  const cleanupPayments = [];
  const cleanupOrders = [];
  const results = [];

  const postQuote = async (targetPackageId) => {
    const res = await retryFetch(`${baseUrl}/api/payment/upgrade-quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ targetPackageId }),
      signal: AbortSignal.timeout(30_000),
    });
    return { status: res.status, json: await res.json() };
  };

  const postOrder = async (payload) => {
    const res = await retryFetch(`${baseUrl}/api/payment/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json();
    if (json?.id) cleanupOrders.push(json.id);
    return { status: res.status, json };
  };

  try {
    const futureIso = new Date(Date.now() + 80 * 86_400_000).toISOString();
    const pastIso = new Date(Date.now() - 86_400_000).toISOString();

    // 1. Test all 7 standard same-package upgrade quotes & order amounts
    const stdCases = [
      ['test_mts', 'complete_mts', ['MTS'], 19900, 180000],
      ['test_postman', 'complete_postman', ['POSTMAN'], 24900, 225000],
      ['test_pa', 'complete_pa', ['PA'], 39900, 310000],
      ['test_postman_mts', 'complete_postman_mts', ['POSTMAN', 'MTS'], 34800, 265100],
      ['test_pa_mts', 'complete_pa_mts', ['PA', 'MTS'], 49800, 350100],
      ['test_pa_postman', 'complete_pa_postman', ['PA', 'POSTMAN'], 54800, 395100],
      ['test_pa_postman_mts', 'complete_pa_postman_mts', ['PA', 'POSTMAN', 'MTS'], 64700, 435200],
    ];

    for (const [tbId, ccId, exams, paidPaise, expectedUpgradePaise] of stdCases) {
      const pid = `pay_qa_${tbId}_${Date.now()}`;
      cleanupPayments.push(pid);
      await fsPatch(gcloudToken, 'payments', pid, {
        paymentId: pid,
        userId: uid,
        userName: 'QA Synthetic Student',
        planId: tbId,
        planName: tbId,
        courseType: 'test_batch',
        includedExams: exams,
        amountInPaise: paidPaise,
        amountInr: paidPaise / 100,
        currency: 'INR',
        status: 'verified',
        refundStatus: 'none',
        verifiedAt: new Date().toISOString(),
      });
      const entMap = {};
      for (const ex of exams) {
        entMap[ex] = {
          examCategory: ex,
          courseType: 'test_batch',
          packageId: tbId,
          status: 'active',
          purchasedAt: new Date().toISOString(),
          validUntil: futureIso,
          paymentId: pid,
        };
      }
      await fsPatch(gcloudToken, 'users', uid, { isPro: true, planTier: 'pro', activePlanId: tbId, examEntitlements: entMap });

      const q = await postQuote(ccId);
      results.push({
        test: `upgrade_quote_${ccId}`,
        eligible: q.json?.eligible,
        finalPayablePaise: q.json?.finalPayablePaise,
        expectedUpgradePaise,
        pass: q.status === 200 && q.json?.eligible === true && q.json?.finalPayablePaise === expectedUpgradePaise,
      });
    }

    // 2. Concurrent reservation + simulated payment.failed release + simulated payment.captured upgrade + duplicate credit block
    const pidSim = `pay_qa_sim_${Date.now()}`;
    cleanupPayments.push(pidSim);
    await fsPatch(gcloudToken, 'payments', pidSim, {
      paymentId: pidSim,
      userId: uid,
      userName: 'QA Synthetic Student',
      planId: 'test_mts',
      planName: 'MTS Test Batch',
      courseType: 'test_batch',
      includedExams: ['MTS'],
      amountInPaise: 19900,
      amountInr: 199,
      currency: 'INR',
      status: 'verified',
      refundStatus: 'none',
      verifiedAt: new Date().toISOString(),
    });
    await fsPatch(gcloudToken, 'users', uid, {
      isPro: true,
      planTier: 'pro',
      activePlanId: 'test_mts',
      examEntitlements: {
        MTS: { examCategory: 'MTS', courseType: 'test_batch', packageId: 'test_mts', status: 'active', purchasedAt: new Date().toISOString(), validUntil: futureIso, paymentId: pidSim },
      },
    });

    // Tampered upgrade amount rejected
    const tamper = await postOrder({ userId: uid, packageId: 'complete_mts', isUpgrade: true, amountInPaise: 100 });
    results.push({ test: 'reject_tampered_upgrade_amount', status: tamper.status, code: tamper.json?.code, pass: tamper.status === 400 && tamper.json?.code === 'TAMPERED_AMOUNT' });

    // IP upgrade rejected
    const ipUp = await postOrder({ userId: uid, courseType: 'complete', exams: ['IP'], isUpgrade: true });
    results.push({ test: 'reject_ip_upgrade', status: ipUp.status, code: ipUp.json?.code, pass: ipUp.status === 400 && ipUp.json?.code === 'IP_COURSE_COMING_SOON' });

    // First upgrade order succeeds & reserves credit
    const ord1 = await postOrder({ userId: uid, packageId: 'complete_mts', isUpgrade: true });
    results.push({ test: 'upgrade_order_reserve_180000', status: ord1.status, amount: ord1.json?.amount, pass: ord1.status === 200 && ord1.json?.amount === 180000 });

    // Second/concurrent upgrade order on same credit -> blocked (NO_REMAINING_CREDIT or CREDIT_ALREADY_RESERVED)
    const ord2 = await postOrder({ userId: uid, packageId: 'complete_mts', isUpgrade: true });
    results.push({
      test: 'reject_concurrent_double_credit',
      status: ord2.status,
      code: ord2.json?.code,
      pass:
        (ord2.status === 409 && ord2.json?.code === 'CREDIT_ALREADY_RESERVED') ||
        (ord2.status === 400 && ord2.json?.code === 'NO_REMAINING_CREDIT'),
    });

    // [SIMULATED] payment.failed releases reservation
    if (webhookSecret && ord1.json?.id) {
      const failBody = JSON.stringify({
        event: 'payment.failed',
        payload: { payment: { entity: { id: `pay_fail_${Date.now()}`, order_id: ord1.json.id, amount: 180000, notes: { userId: uid } } } },
      });
      const fSig = crypto.createHmac('sha256', webhookSecret).update(failBody).digest('hex');
      await fetch(`${baseUrl}/api/payment/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': fSig },
        body: failBody,
      });
      // Now reservation should be released, so a fresh upgrade order succeeds!
      const ordAfterFail = await postOrder({ userId: uid, packageId: 'complete_mts', isUpgrade: true });
      results.push({ test: 'simulated_fail_releases_reservation', status: ordAfterFail.status, amount: ordAfterFail.json?.amount, pass: ordAfterFail.status === 200 && ordAfterFail.json?.amount === 180000 });

      // [SIMULATED] payment.captured activates Complete Course & consumes credit
      const upPayId = `pay_up_ok_${Date.now()}`;
      cleanupPayments.push(upPayId);
      const capBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: upPayId,
              order_id: ordAfterFail.json.id,
              amount: 180000,
              currency: 'INR',
              status: 'captured',
              notes: { userId: uid, packageId: 'complete_mts', planType: 'complete_mts' },
            },
          },
        },
      });
      const cSig = crypto.createHmac('sha256', webhookSecret).update(capBody).digest('hex');
      const capRes = await fetch(`${baseUrl}/api/payment/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': cSig },
        body: capBody,
      });
      results.push({ test: 'simulated_upgrade_activation', status: capRes.status, pass: capRes.status === 200 });

      // 3. Downloadable PDF Receipt checks
      const rUnauth = await fetch(`${baseUrl}/api/payment/receipt?paymentId=${upPayId}`);
      const rValid = await fetch(`${baseUrl}/api/payment/receipt?paymentId=${upPayId}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const pdfHead = Buffer.from(await rValid.arrayBuffer()).slice(0, 5).toString('ascii');
      results.push({ test: 'receipt_unauth_401', status: rUnauth.status, pass: rUnauth.status === 401 });
      results.push({ test: 'receipt_pdf_200_valid', status: rValid.status, pdfHead, pass: rValid.status === 200 && pdfHead === '%PDF-' });
    }

    // 4. Expired Test Batch rejected + Cross-account payment rejected
    await fsPatch(gcloudToken, 'users', uid, {
      isPro: true,
      examEntitlements: {
        MTS: { examCategory: 'MTS', courseType: 'test_batch', packageId: 'test_mts', status: 'active', purchasedAt: pastIso, validUntil: pastIso, paymentId: pidSim },
      },
    });
    const expQ = await postQuote('complete_mts');
    results.push({ test: 'reject_expired_test_batch', reasonCode: expQ.json?.reasonCode, pass: expQ.json?.eligible === false && expQ.json?.reasonCode === 'TEST_BATCH_EXPIRED' });

    const otherPid = `pay_other_${Date.now()}`;
    cleanupPayments.push(otherPid);
    await fsPatch(gcloudToken, 'payments', otherPid, {
      paymentId: otherPid, userId: 'another_student_uid', amountInPaise: 19900, status: 'verified',
    });
    await fsPatch(gcloudToken, 'users', uid, {
      isPro: true,
      examEntitlements: {
        MTS: { examCategory: 'MTS', courseType: 'test_batch', packageId: 'test_mts', status: 'active', purchasedAt: new Date().toISOString(), validUntil: futureIso, paymentId: otherPid },
      },
    });
    const crossQ = await postQuote('complete_mts');
    const crossReceipt = await fetch(`${baseUrl}/api/payment/receipt?paymentId=${otherPid}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    results.push({ test: 'reject_cross_account_upgrade', reasonCode: crossQ.json?.reasonCode, pass: crossQ.json?.eligible === false && crossQ.json?.reasonCode === 'CROSS_ACCOUNT_PAYMENT_DENIED' });
    results.push({ test: 'reject_cross_account_receipt_403', status: crossReceipt.status, pass: crossReceipt.status === 403 });
  } finally {
    // Restore original student doc & delete temporary docs
    if (origUserSnap?.fields) {
      await fetch(
        `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
        { method: 'PATCH', headers: { Authorization: `Bearer ${gcloudToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: origUserSnap.fields }) }
      ).catch(() => {});
    }
    await Promise.all([
      ...cleanupPayments.map((id) => fsDel(gcloudToken, 'payments', id)),
      ...cleanupOrders.map((id) => fsDel(gcloudToken, 'paymentOrders', id)),
      ...cleanupOrders.map((id) => fsDel(gcloudToken, 'creditReservations', id)),
    ]);
  }

  fs.writeFileSync(path.join(SCRATCH_DIR, 'step5-business-policies-staging.json'), JSON.stringify({ verifiedAt: new Date().toISOString(), results }, null, 2));
  console.log('\n=== STEP 5 LIVE BUSINESS POLICIES STAGING QA ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} | ${r.test} | ${JSON.stringify(r)}`);
  }
  if (!results.every((r) => r.pass)) process.exit(1);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
