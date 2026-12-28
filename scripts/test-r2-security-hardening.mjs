import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const BASE_URL = 'http://localhost:9002';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080';
const PROJECT_ID = 'demo-anjalkaran-staging';
const REPORT_JSON = path.join(process.cwd(), 'docs', 'academy-v2', '113_R2_SECURITY_HARDENING_EVIDENCE.json');
const GIT_COMMIT = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
const adminHeaders = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };

function loadR2Env() {
  const envFile = path.join(process.cwd(), '.env.r2.local');
  const out = {};
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

function signShortLivedR2Url(env, objectKey, ttlSeconds) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const parsed = new URL(env.R2_ENDPOINT);
  const host = parsed.host;
  const canonicalUri = `/${encodeURIComponent(env.R2_BUCKET_NAME)}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const qp = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.R2_ACCESS_KEY_ID}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(ttlSeconds),
    'X-Amz-SignedHeaders': 'host',
  };
  const canonicalQuery = Object.keys(qp).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(qp[k])}`).join('&');
  const canonicalRequest = ['HEAD', canonicalUri, canonicalQuery, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const hash = (d) => crypto.createHash('sha256').update(d).digest('hex');
  const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, hash(canonicalRequest)].join('\n');
  const kDate = hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, dateStamp);
  const kRegion = hmac(kDate, 'auto');
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const sig = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  return `${env.R2_ENDPOINT}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${sig}`;
}

async function patchDoc(docPath, fields, mask) {
  const qs = mask.map((m) => `updateMask.fieldPaths=${encodeURIComponent(m)}`).join('&');
  const res = await fetch(`${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}?${qs}`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`Patch ${docPath} failed: HTTP ${res.status}`);
}

async function seedPilotAndDraftLessons() {
  const baseFields = {
    episodeId: { stringValue: 'PILOT-R2-TA' },
    title: { stringValue: 'Staging R2 Pilot — Tamil' },
    accessTier: { stringValue: 'premium' },
    status: { stringValue: 'PUBLISHED' },
    variants: {
      mapValue: {
        fields: {
          Tamil: {
            mapValue: {
              fields: {
                language: { stringValue: 'Tamil' },
                provider: { stringValue: 'cloudflare_r2' },
                providerAssetId: { stringValue: 'staging-pilot/a-ep001-ta.mp4' },
                status: { stringValue: 'PUBLISHED' },
              },
            },
          },
        },
      },
    },
  };
  await fetch(`${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/lessons?documentId=lesson-r2-pilot-ta`, {
    method: 'POST', headers: adminHeaders, body: JSON.stringify({ fields: baseFields }),
  });
  await fetch(`${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/lessons?documentId=lesson-draft-unpublished`, {
    method: 'POST', headers: adminHeaders, body: JSON.stringify({ fields: { ...baseFields, status: { stringValue: 'DRAFT' } } }),
  });
}

async function tokenReq(body) {
  const res = await fetch(`${BASE_URL}/api/video/playback-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, retryAfter: res.headers.get('retry-after') };
}

async function main() {
  await seedPilotAndDraftLessons();
  const checks = [];
  const check = (name, ok, detail) => {
    checks.push({ name, status: ok ? 'PASS — LIVE R2 SECURITY' : 'FAIL', detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${name} — ${detail}`);
    if (!ok) throw new Error(`Security check failed: ${name} (${detail})`);
  };

  // 1. Arbitrary object-key signing prevention (no lessonId)
  const r1 = await tokenReq({ userId: 'stg-premium-video', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Arbitrary R2 object-key signing denied without lessonId', r1.status === 403 && r1.json.code === 'ARBITRARY_OBJECT_KEY_DENIED', `HTTP ${r1.status} ${r1.json.code}`);

  // 2. Arbitrary object-key signing prevention (unregistered key on valid lessonId)
  const r2 = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/other-unregistered.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Unregistered R2 object key denied for valid lessonId', r2.status === 403 && r2.json.code === 'ARBITRARY_OBJECT_KEY_DENIED', `HTTP ${r2.status} ${r2.json.code}`);

  // 3. Path traversal rejection
  const r3 = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: '../secrets/private.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Path traversal object key rejected', r3.status === 400 && r3.json.code === 'INVALID_ASSET_KEY', `HTTP ${r3.status} ${r3.json.code}`);

  // 4. Client-side accessTier='free' downgrade attack blocked
  const r4 = await tokenReq({ userId: 'stg-mts-free', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'free' });
  check('Client-side accessTier=free downgrade blocked by server-authoritative lesson lookup', r4.status === 403 && r4.json.code === 'SUBSCRIPTION_REQUIRED', `HTTP ${r4.status} ${r4.json.code}`);

  // 5. Unpublished DRAFT lesson denied
  const r5 = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-draft-unpublished', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
  check('Unpublished DRAFT lesson denied', r5.status === 403 && r5.json.code === 'LESSON_UNPUBLISHED', `HTTP ${r5.status} ${r5.json.code}`);

  // 6. Live Cloudflare R2 Signed URL Expiry (2s TTL -> HTTP 200 before expiry, HTTP 403 after expiry)
  const r2Env = loadR2Env();
  const shortUrl = signShortLivedR2Url(r2Env, 'staging-pilot/a-ep001-ta.mp4', 2);
  const beforeExp = await fetch(shortUrl, { method: 'HEAD' });
  await new Promise((r) => setTimeout(r, 3200));
  const afterExp = await fetch(shortUrl, { method: 'HEAD' });
  check('Live Cloudflare R2 enforces signed URL expiry (2s TTL)', beforeExp.status === 200 && afterExp.status === 403, `beforeExpiry=HTTP ${beforeExp.status}, afterExpiry=HTTP ${afterExp.status} (URL redacted)`);

  // 7. Revoked device session blocked before renewal
  const rDevOk = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'sec-dev-revoke-1' });
  await patchDoc('users/stg-premium-video/devices/sec-dev-revoke-1', { active: { booleanValue: false } }, ['active']);
  const rDevBlocked = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'sec-dev-revoke-1' });
  check('Revoked device session blocked on playback renewal', rDevOk.status === 200 && rDevBlocked.status === 403 && rDevBlocked.json.code === 'DEVICE_REVOKED', `initial=HTTP ${rDevOk.status}, afterRevoke=HTTP ${rDevBlocked.status} ${rDevBlocked.json.code}`);

  // 8. Concurrent device registration race (4 parallel distinct devices -> max 2 allowed)
  const raceResults = await Promise.all(
    ['race-d1', 'race-d2', 'race-d3', 'race-d4'].map((deviceId) =>
      tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId })
    )
  );
  const race200 = raceResults.filter((r) => r.status === 200).length;
  const race403 = raceResults.filter((r) => r.status === 403 && r.json.code === 'DEVICE_LIMIT_EXCEEDED').length;
  check('Concurrent device registration enforces strict 2-device atomic cap', race200 <= 2 && race403 >= 2, `allowed200=${race200}, blocked403=${race403}`);

  // 9. Subscription revocation before renewal
  await patchDoc('users/stg-premium-video', { accountStatus: { stringValue: 'revoked' } }, ['accountStatus']);
  const rRev = await tokenReq({ userId: 'stg-premium-video', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium', deviceId: 'race-d1' });
  check('Subscription/account revocation blocks playback URL renewal', rRev.status === 403 && rRev.json.code === 'ACCOUNT_REVOKED', `HTTP ${rRev.status} ${rRev.json.code}`);

  // 10. Rate limiting (HTTP 429 RATE_LIMITED after 20 requests/min for a user)
  let hit429 = false;
  let retryAfter = null;
  for (let i = 0; i < 23; i++) {
    const rr = await tokenReq({ userId: 'stg-rate-limit-probe', lessonId: 'lesson-r2-pilot-ta', assetId: 'staging-pilot/a-ep001-ta.mp4', provider: 'cloudflare_r2', accessTier: 'premium' });
    if (rr.status === 429 && rr.json.code === 'RATE_LIMITED') {
      hit429 = true;
      retryAfter = rr.retryAfter;
      break;
    }
  }
  check('Playback token endpoint enforces per-user rate limiting (HTTP 429)', hit429, `hit429=${hit429}, retryAfter=${retryAfter}s`);

  const evidence = {
    generatedAt: new Date().toISOString(),
    gitCommit: GIT_COMMIT,
    environment: 'local-staging-api + live-cloudflare-r2',
    securityNotes: [
      'A previously issued short-lived signed URL (default TTL 600s) remains usable until its expiry timestamp even if subscription or device is revoked mid-window; renewal is strictly denied.',
      'Short-lived signed URLs + server entitlement + watermark reduce unauthorized link sharing but do NOT claim complete download prevention or DRM/screen-recording prevention.',
      'Complete signed URLs and R2 credentials are strictly redacted from logs and evidence.'
    ],
    checks,
    secretsAndSignedUrlsRedacted: true,
  };
  fs.writeFileSync(REPORT_JSON, JSON.stringify(evidence, null, 2));
  console.log(`\nALL ${checks.length}/${checks.length} R2 VIDEO SECURITY HARDENING CHECKS PASSED.`);
}

main().catch((e) => {
  console.error('Security hardening test failed:', e);
  process.exit(1);
});
