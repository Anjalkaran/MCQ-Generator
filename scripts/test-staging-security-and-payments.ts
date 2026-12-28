/**
 * Automated Defensive Authorization Tests for `firestore.rules.v2.draft`
 * against the isolated Firebase Emulator (`demo-anjalkaran-staging`).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const AUTH_EMU = 'http://127.0.0.1:9099';
const FS_EMU = 'http://127.0.0.1:8080/v1/projects/demo-anjalkaran-staging/databases/(default)/documents';

function getStagingPassword(): string {
  if (process.env.STAGING_TEST_PASSWORD) return process.env.STAGING_TEST_PASSWORD;
  const credPath = path.join(process.cwd(), '.staging-credentials.local');
  const raw = fs.readFileSync(credPath, 'utf8');
  const m = raw.match(/^SHARED_STAGING_PASSWORD=(.+)$/m);
  if (!m) throw new Error('Missing SHARED_STAGING_PASSWORD in .staging-credentials.local');
  return m[1].trim();
}

async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(
    `${AUTH_EMU}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-staging-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data: any = await res.json();
  if (!res.ok || !data.idToken) {
    throw new Error(`Sign-in failed for ${email}: ${JSON.stringify(data)}`);
  }
  return data.idToken;
}

async function fsGet(docPath: string, idToken?: string): Promise<number> {
  const res = await fetch(`${FS_EMU}/${docPath}`, {
    headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
  });
  return res.status;
}

async function fsPatch(docPath: string, fields: Record<string, any>, idToken?: string): Promise<number> {
  const mask = Object.keys(fields)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  const res = await fetch(`${FS_EMU}/${docPath}?${mask}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ fields }),
  });
  return res.status;
}

async function run() {
  const password = getStagingPassword();
  const freeToken = await signIn('mts.free@staging.anjalkaran.local', password);
  const proToken = await signIn('mts.pro@staging.anjalkaran.local', password);
  const adminToken = await signIn('admin@anjalkaran.com', password);

  const results: { name: string; status: 'PASS' | 'FAIL'; detail: string }[] = [];
  const check = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      results.push({ name, status: 'PASS', detail: 'Verified against live Firestore emulator' });
      console.log(`PASS: ${name}`);
    } catch (e: any) {
      results.push({ name, status: 'FAIL', detail: e.message });
      console.error(`FAIL: ${name} -> ${e.message}`);
      process.exitCode = 1;
    }
  };

  await check('Unauthenticated user denied reading student profile', async () => {
    assert.equal(await fsGet('users/stg-mts-pro'), 403);
  });

  await check('Student can read own profile', async () => {
    assert.equal(await fsGet('users/stg-mts-free', freeToken), 200);
  });

  await check('Student DENIED reading another student profile', async () => {
    assert.equal(await fsGet('users/stg-mts-pro', freeToken), 403);
  });

  await check('Student can update own non-entitlement field (preferredLanguage)', async () => {
    assert.equal(
      await fsPatch('users/stg-mts-free', { preferredLanguage: { stringValue: 'Tamil' } }, freeToken),
      200
    );
  });

  await check('Student DENIED self-escalating isPro on own profile', async () => {
    assert.equal(
      await fsPatch('users/stg-mts-free', { isPro: { booleanValue: true } }, freeToken),
      403
    );
  });

  await check('Student DENIED reading another student exam history', async () => {
    assert.equal(await fsGet('examHistory/hist-stg-1', freeToken), 403);
  });

  await check('Pro student can read own exam history', async () => {
    assert.equal(await fsGet('examHistory/hist-stg-1', proToken), 200);
  });

  await check('Student DENIED reading another student payment record', async () => {
    assert.equal(await fsGet('payments/pay_stg_mts_pro_001', freeToken), 403);
  });

  await check('Pro student can read own payment record', async () => {
    assert.equal(await fsGet('payments/pay_stg_mts_pro_001', proToken), 200);
  });

  await check('Student DENIED forging payment record directly in Firestore', async () => {
    assert.equal(
      await fsPatch('payments/pay_forged_1', { status: { stringValue: 'verified' } }, freeToken),
      403
    );
  });

  await check('Student DENIED publishing or editing lessons catalog', async () => {
    assert.equal(
      await fsPatch('lessons/forged-lesson', { title: { stringValue: 'Hacked' } }, freeToken),
      403
    );
  });

  await check('Admin can read student profiles and payment ledger', async () => {
    assert.equal(await fsGet('users/stg-mts-pro', adminToken), 200);
    assert.equal(await fsGet('payments/pay_stg_mts_pro_001', adminToken), 200);
  });

  await check('Admin can create/publish structured lessons', async () => {
    assert.equal(
      await fsPatch(
        'lessons/lesson-rules-test',
        {
          episodeId: { stringValue: 'RULES-EP001' },
          title: { stringValue: 'Rules Verification Lesson' },
          status: { stringValue: 'DRAFT' },
        },
        adminToken
      ),
      200
    );
  });

  // Stage 3 Regression Tests for Stage 2 Fixes (studyPlanner, mcqHistory, syllabusMaterials, Storage)
  await check('Regression: Pro student can read own studyPlanner/current subcollection', async () => {
    assert.equal(await fsGet('users/stg-mts-pro/studyPlanner/current', proToken), 200);
  });

  await check('Regression: Free student DENIED reading Pro student studyPlanner/current', async () => {
    assert.equal(await fsGet('users/stg-mts-pro/studyPlanner/current', freeToken), 403);
  });

  await check('Regression: Pro student can read own mcqHistory record', async () => {
    assert.equal(await fsGet('mcqHistory/hist-stg-1', proToken), 200);
  });

  await check('Regression: Free student DENIED reading Pro student mcqHistory record', async () => {
    assert.equal(await fsGet('mcqHistory/hist-stg-1', freeToken), 403);
  });

  await check('Regression: Student DENIED writing to syllabusMaterials catalog', async () => {
    assert.equal(
      await fsPatch('syllabusMaterials/forged-mat', { fileName: { stringValue: 'x' } }, freeToken),
      403
    );
  });

  await check('Regression: Firebase Storage denies unauthenticated upload to study-materials', async () => {
    const res = await fetch(
      'http://127.0.0.1:9199/v0/b/demo-anjalkaran-staging.appspot.com/o?uploadType=media&name=study-materials/unauthorized.pdf',
      { method: 'POST', body: 'test' }
    );
    assert.ok(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
  });

  await check('Regression: Firebase Storage denies student upload to premium-materials', async () => {
    const res = await fetch(
      'http://127.0.0.1:9199/v0/b/demo-anjalkaran-staging.appspot.com/o?uploadType=media&name=premium-materials/student-attempt.pdf',
      { method: 'POST', headers: { Authorization: `Bearer ${freeToken}` }, body: 'test' }
    );
    assert.ok(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
  });

  console.log(`\nSecurity Rules Summary: ${results.filter((r) => r.status === 'PASS').length}/${results.length} PASSED`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
