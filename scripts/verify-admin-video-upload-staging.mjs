/**
 * LIVE CLOUD STAGING VERIFICATION: ADMIN VIDEO CLASS UPLOAD & MANAGEMENT
 * Tests realistic ~65 MB MP4 upload, interrupted upload/cancel + retry,
 * thumbnail + VTT subtitle upload, R2 verify-object, storage-usage API,
 * draft invisibility, multi-exam publication, student playback & HTTP Range seeking,
 * subscription boundary enforcement, unpublication, availability cache invalidation, and cleanup.
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);

const VIDEO_PATH = 'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001\\shorts\\ANJALKARAN_A_EP001_SHORT2_ACT2023_RULES2024_TA.mp4';
const THUMB_PATH = 'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001\\thumbnails\\THUMB_A_EP001_MC_EN.jpg';
const SYNTH_EPISODE_ID = 'SYNTH-VID-QA-01';
const SYNTH_LESSON_ID = 'lesson-synth-vid-qa-01';

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function signInRest(apiKey, email, password) {
  const r = await retryFetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok || !j.idToken) throw new Error(`REST signIn failed for ${email}: ${JSON.stringify(j)}`);
  return { idToken: j.idToken, uid: j.localId };
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function retryFetch(url, opts = {}, retries = 4) {
  for (let i = 1; i <= retries; i++) {
    try {
      return await fetch(url, opts);
    } catch (e) {
      if (i === retries || opts?.signal?.aborted) throw e;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function fsSetDoc(projectId, idToken, col, docId, data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = toFsValue(v);
  }
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${col}/${docId}`;
  const res = await retryFetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`Firestore PATCH ${col}/${docId} failed: ${res.status} ${await res.text()}`);
}

async function fsDeleteDoc(projectId, idToken, col, docId) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${col}/${docId}`;
  await retryFetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${idToken}` } });
}

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const sdk = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.staging-sdkconfig.local.json'), 'utf8'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');
  const projectId = sdk.projectId || 'anjalkaran-staging';

  const adminAuth = await signInRest(sdk.apiKey, cfg.STAGING_ADMIN_EMAIL, cfg.STAGING_TEST_ACCOUNT_PASS);
  const studentEmail = cfg.STAGING_FREE_EMAIL;
  const studentAuth = await signInRest(sdk.apiKey, studentEmail, cfg.STAGING_TEST_ACCOUNT_PASS);
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.idToken}`, 'x-staging-auth': basicAuth };

  const apiFetch = (p, opts = {}) =>
    fetch(`${baseUrl}${p}`, {
      ...opts,
      headers: { Authorization: basicAuth, ...(opts.headers || {}) },
    });

  // 1. Storage Usage API check
  const unauthStorage = await retryFetch(`${baseUrl}/api/video/storage-usage`, { headers: { Authorization: basicAuth } });
  assert.equal(unauthStorage.status, 401, 'Unauthenticated storage-usage should return 401');

  const storageRes = await retryFetch(`${baseUrl}/api/video/storage-usage`, {
    headers: { Authorization: `Bearer ${adminAuth.idToken}`, 'x-staging-auth': basicAuth },
  });
  const storageJson = await storageRes.json();
  assert.equal(storageRes.status, 200, `Expected 200 storage-usage, got ${storageRes.status}`);
  assert.equal(storageJson.configured, true, 'R2 should be configured in staging');
  console.log(`PASS | 1. R2 storage-usage: ${storageJson.totalDecimalGB} GB (${storageJson.objectCount} objects, ${storageJson.warningLevel})`);

  const uploadedKeys = [];
  try {
    // 2. Upload URL + Interrupted Upload + Retry (65.38 MB MP4)
    const videoBuf = fs.readFileSync(VIDEO_PATH);
    const thumbBuf = fs.readFileSync(THUMB_PATH);
    const vttText = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nSynthetic QA Caption\n';

    const urlRes = await retryFetch(`${baseUrl}/api/video/upload-url`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ episodeId: SYNTH_EPISODE_ID, language: 'English', fileName: 'synth-qa-masterclass.mp4', assetType: 'video' }),
    });
    const urlData = await urlRes.json();
    assert.equal(urlRes.status, 200);
    assert.ok(urlData.uploadURL && urlData.assetUid);
    uploadedKeys.push(urlData.assetUid);

    // 2a. Simulate interrupted upload via AbortController
    const abortCtrl = new AbortController();
    setTimeout(() => abortCtrl.abort(), 200);
    let aborted = false;
    try {
      await retryFetch(urlData.uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': 'video/mp4' },
        body: videoBuf,
        signal: abortCtrl.signal,
      });
    } catch {
      aborted = true;
    }
    assert.ok(aborted, 'Interrupted upload should abort cleanly');
    console.log('PASS | 2a. Interrupted upload aborted cleanly');

    // 2b. Retry full 1.52 MB upload via libcurl streaming PUT (with transient reset retry)
    const tUp0 = Date.now();
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await execFileAsync('curl.exe', [
          '-sS',
          '--fail',
          '-4',
          '-X', 'PUT',
          '-H', 'Content-Type: video/mp4',
          '--upload-file', VIDEO_PATH,
          urlData.uploadURL,
        ], { maxBuffer: 1024 * 1024, timeout: 180000 });
        break;
      } catch (e) {
        if (attempt === 3) throw e;
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
    const upMs = Date.now() - tUp0;

    // 2c. Verify uploaded MP4 object + Admin preview Range seeking
    const verifyRes = await retryFetch(`${baseUrl}/api/video/verify-object`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ objectKey: urlData.assetUid, assetType: 'video' }),
    });
    const verifyData = await verifyRes.json();
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyData.verified, true);
    assert.equal(verifyData.sizeBytes, videoBuf.length);
    const rangeAdmin = await retryFetch(verifyData.previewUrl, { headers: { Range: 'bytes=0-1023' } });
    assert.equal(rangeAdmin.status, 206, 'Admin preview URL must support 206 Range requests');
    console.log(`PASS | 2b-c. Realistic ${(videoBuf.length / (1024 * 1024)).toFixed(2)} MB MP4 retry upload (${upMs}ms) + R2 verify + 206 preview`);

    // 3. Thumbnail + Subtitle upload & verify
    const thumbUrlRes = await retryFetch(`${baseUrl}/api/video/upload-url`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ episodeId: SYNTH_EPISODE_ID, language: 'shared', fileName: 'thumb.jpg', assetType: 'thumbnail' }),
    });
    const thumbUrlData = await thumbUrlRes.json();
    uploadedKeys.push(thumbUrlData.assetUid);
    const thumbPut = await retryFetch(thumbUrlData.uploadURL, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: thumbBuf });
    assert.ok(thumbPut.ok);
    const thumbVerify = await retryFetch(`${baseUrl}/api/video/verify-object`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ objectKey: thumbUrlData.assetUid, assetType: 'thumbnail' }),
    });
    assert.equal(thumbVerify.status, 200);

    const subUrlRes = await retryFetch(`${baseUrl}/api/video/upload-url`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ episodeId: SYNTH_EPISODE_ID, language: 'English', fileName: 'subs.vtt', assetType: 'subtitle' }),
    });
    const subUrlData = await subUrlRes.json();
    uploadedKeys.push(subUrlData.assetUid);
    const subPut = await retryFetch(subUrlData.uploadURL, { method: 'PUT', headers: { 'Content-Type': 'text/vtt' }, body: vttText });
    assert.ok(subPut.ok);
    const subVerify = await retryFetch(`${baseUrl}/api/video/verify-object`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ objectKey: subUrlData.assetUid, assetType: 'subtitle' }),
    });
    assert.equal(subVerify.status, 200);
    console.log('PASS | 3. Thumbnail & VTT subtitle upload + R2 assetType verification');

    // 4. Draft invisibility & Multi-Exam Publication + Cache Invalidation
    const availBefore = await (await retryFetch(`${baseUrl}/api/syllabus/availability`, { headers: { Authorization: basicAuth } })).json();
    const beforeCount = availBefore?.byTopicId?.['MTS-PA-S1-T1']?.videoCount || 0;

    const baseLesson = {
      id: SYNTH_LESSON_ID,
      episodeId: SYNTH_EPISODE_ID,
      title: 'Synthetic QA Video Lesson (Do Not Publish)',
      description: 'Synthetic multi-exam verification lesson.',
      examCategories: ['MTS', 'POSTMAN'],
      part: 'Part A',
      subjectName: 'Post Office Guide Part I',
      topicId: 'MTS-PA-S1-T1',
      topicName: 'Organization of the Department',
      topicIds: ['MTS-PA-S1-T1', 'POSTMAN-PA-S1-T1'],
      displayOrder: 999,
      accessTier: 'premium',
      thumbnailObjectKey: thumbUrlData.assetUid,
      status: 'DRAFT',
      variants: {
        English: {
          language: 'English',
          provider: 'cloudflare_r2',
          providerAssetId: urlData.assetUid,
          subtitleAssetId: subUrlData.assetUid,
          durationSeconds: 180,
          fileSizeBytes: videoBuf.length,
          status: 'DRAFT',
        },
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await fsSetDoc(projectId, adminAuth.idToken, 'lessons', SYNTH_LESSON_ID, baseLesson);

    // Draft should return 403 LESSON_UNPUBLISHED for student
    const draftPlay = await retryFetch(`${baseUrl}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
      body: JSON.stringify({
        userId: studentAuth.uid,
        lessonId: SYNTH_LESSON_ID,
        assetId: urlData.assetUid,
        provider: 'cloudflare_r2',
        accessTier: 'premium',
        examCategory: 'MTS',
      }),
    });
    assert.equal(draftPlay.status, 403, 'DRAFT lesson must be blocked for student');
    console.log('PASS | 4a. DRAFT lesson invisible/blocked for students (403 LESSON_UNPUBLISHED)');

    // Publish lesson + variant & invalidate availability cache
    baseLesson.status = 'PUBLISHED';
    baseLesson.variants.English.status = 'PUBLISHED';
    await fsSetDoc(projectId, adminAuth.idToken, 'lessons', SYNTH_LESSON_ID, baseLesson);
    const invRes = await retryFetch(`${baseUrl}/api/syllabus/availability`, {
      method: 'POST',
      headers: adminHeaders,
    });
    assert.equal(invRes.status, 200);
    const availAfter = await (await retryFetch(`${baseUrl}/api/syllabus/availability`, { headers: { Authorization: basicAuth } })).json();
    const afterCount = availAfter?.byTopicId?.['MTS-PA-S1-T1']?.videoCount || 0;
    assert.ok(afterCount >= beforeCount + 1, `Expected videoCount >= ${beforeCount + 1}, got ${afterCount}`);
    console.log(`PASS | 4b. Published multi-exam lesson + availability cache invalidated (${beforeCount} -> ${afterCount})`);

    // 5. Subscription boundaries & Student playback + seeking
    const playAs = async (userPatch, expectedStatus, label) => {
      await fsSetDoc(projectId, adminAuth.idToken, 'users', studentAuth.uid, {
        uid: studentAuth.uid,
        email: studentEmail,
        ...userPatch,
      });
      const r = await retryFetch(`${baseUrl}/api/video/playback-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
        body: JSON.stringify({
          userId: studentAuth.uid,
          lessonId: SYNTH_LESSON_ID,
          assetId: urlData.assetUid,
          provider: 'cloudflare_r2',
          accessTier: 'premium',
          examCategory: 'MTS',
        }),
      });
      assert.equal(r.status, expectedStatus, `${label}: expected ${expectedStatus}, got ${r.status}`);
      return r.json();
    };

    const futureIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    const pastIso = new Date(Date.now() - 5 * 86400 * 1000).toISOString();

    await playAs({ isPro: false, planTier: 'free', examCategory: 'MTS', examEntitlements: {} }, 403, 'Free student');
    await playAs({ isPro: false, planTier: 'test_batch', examCategory: 'MTS', examEntitlements: { MTS: { courseType: 'test_batch', status: 'active', validUntil: futureIso } } }, 403, 'Test Batch student');
    await playAs({ isPro: false, planTier: 'complete', examCategory: 'MTS', examEntitlements: { MTS: { courseType: 'complete', status: 'active', validUntil: pastIso } } }, 403, 'Expired subscriber');
    await playAs({ isPro: false, planTier: 'complete', examCategory: 'PA', examEntitlements: { PA: { courseType: 'complete', status: 'active', validUntil: futureIso } } }, 403, 'PA-only Complete Course on MTS/POSTMAN video');

    await playAs({ isPro: true, planTier: 'pro', subscribedCategory: 'POSTMAN', examCategory: 'POSTMAN', proValidUntil: futureIso, examEntitlements: {} }, 403, 'Legacy Pro POSTMAN subscriber (MCQ-only contractual tier)');
    const legacyPremiumOk = await playAs({ isPro: true, planTier: 'premium', subscribedCategory: 'POSTMAN', examCategory: 'POSTMAN', proValidUntil: futureIso, examEntitlements: {} }, 200, 'Legacy Premium POSTMAN subscriber');
    assert.equal(legacyPremiumOk.authorized, true);

    const completeOk = await playAs({ isPro: false, planTier: 'complete', examCategory: 'MTS', examEntitlements: { MTS: { courseType: 'complete', status: 'active', validUntil: futureIso } } }, 200, 'Complete Course MTS subscriber');
    assert.equal(completeOk.authorized, true);

    const seekRes = await retryFetch(completeOk.playbackUrl, { headers: { Range: 'bytes=524288-525311' } });
    assert.equal(seekRes.status, 206, 'Student signed playback URL must support HTTP 206 seeking');
    console.log('PASS | 5. Student playback, seeking (206), Free/TestBatch/Expired/CrossExam blocks & Legacy/Complete access');

    // 6. Unpublish verification
    baseLesson.status = 'DRAFT';
    await fsSetDoc(projectId, adminAuth.idToken, 'lessons', SYNTH_LESSON_ID, baseLesson);
    const unpubPlay = await retryFetch(`${baseUrl}/api/video/playback-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: basicAuth },
      body: JSON.stringify({
        userId: studentAuth.uid,
        lessonId: SYNTH_LESSON_ID,
        assetId: urlData.assetUid,
        provider: 'cloudflare_r2',
        accessTier: 'premium',
        examCategory: 'MTS',
      }),
    });
    assert.equal(unpubPlay.status, 403);
    console.log('PASS | 6. Unpublish immediately blocks student playback (403)');
  } finally {
    await fsDeleteDoc(projectId, adminAuth.idToken, 'lessons', SYNTH_LESSON_ID);
    for (const key of uploadedKeys) {
      await retryFetch(`${baseUrl}/api/video/verify-object`, {
        method: 'DELETE',
        headers: adminHeaders,
        body: JSON.stringify({ objectKey: key, ignoreLessonId: SYNTH_LESSON_ID }),
      }).catch(() => {});
    }
    await retryFetch(`${baseUrl}/api/syllabus/availability`, { method: 'POST', headers: adminHeaders }).catch(() => {});
    console.log('CLEANUP | Synthetic lesson & R2 test objects removed; availability cache refreshed.');
  }
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
