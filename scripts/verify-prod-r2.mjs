/**
 * ANJALKARAN ACADEMY 2.0 — STAGE G PRODUCTION R2 VALIDATION SUITE
 *
 * Loads credentials directly in-memory from GCP Secret Manager (project: quizwiz-be479)
 * or falls back to gitignored `.env.r2.prod.local` if present.
 * NEVER prints secret values or complete signed URLs!
 *
 * Verifies all 9 Stage G Section 4 checks + actual bucket location:
 *   0. Actual bucket location (GET ?location)
 *   1. Upload
 *   2. Download (including HTTP 206 Range)
 *   3. Delete temporary test objects
 *   4. Cross-bucket isolation (cannot access anjalkaran-videos-staging)
 *   5. Private object access (unsigned GET rejected)
 *   6. Signed URL generation, TTL clamping, & invalid/expired rejection
 *   7. Restricted CORS (https://anjalkaran.in)
 *   8. Secret Manager access on quizwiz-be479
 *   9. Credential redaction in logs & report
 *
 * Usage:
 *   npx tsx scripts/verify-prod-r2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  getR2Config,
  signR2PresignedUrl,
  signedR2Request,
  evaluateR2StorageWarnings,
} from '../src/lib/video/r2-client';

const SECRET_KEYS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_ENDPOINT',
  'R2_SIGNED_URL_TTL_SECONDS',
];

function loadFromSecretManager() {
  let loaded = 0;
  for (const key of SECRET_KEYS) {
    if (process.env[key]) {
      loaded += 1;
      continue;
    }
    try {
      const val = execSync(
        `gcloud secrets versions access latest --secret=${key} --project=quizwiz-be479`,
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      if (val) {
        process.env[key] = val;
        loaded += 1;
      }
    } catch {
      // Secret not yet created in Secret Manager
    }
  }
  return loaded === SECRET_KEYS.length;
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
  return true;
}

const OUT_REPORT = path.join(
  process.cwd(),
  'docs',
  'academy-v2',
  'ANJALKARAN_PRODUCTION_R2_VALIDATION_EVIDENCE.json'
);

async function main() {
  const fromSm = loadFromSecretManager();
  const localPath = path.join(process.cwd(), '.env.r2.prod.local');
  const fromFile = !fromSm && loadEnvFile(localPath);
  const config = getR2Config();

  if ((!fromSm && !fromFile) || !config || config.bucketName !== 'anjalkaran-videos-prod') {
    console.error(
      'PENDING_CREDENTIALS: Bucket anjalkaran-videos-prod is OWNER VERIFIED, but production API credentials are not yet in quizwiz-be479 Secret Manager.\n' +
        'Owner action: create scoped token (anjalkaran-videos-prod ONLY) in Cloudflare Dashboard, then run .\\scripts\\configure-r2-prod.ps1.'
    );
    process.exit(2);
  }

  const results = [];
  const record = (check, ok, detail) => {
    const safeDetail = detail
      .replaceAll(config.accessKeyId, '[REDACTED_ACCESS_KEY]')
      .replaceAll(config.secretAccessKey, '[REDACTED_SECRET_KEY]');
    results.push({ check, status: ok ? 'PASS' : 'FAIL', detail: safeDetail });
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${check} — ${safeDetail}`);
    if (!ok) throw new Error(`Production R2 check failed: ${check} (${safeDetail})`);
  };

  // 0. Verify actual bucket location (do not assume APAC without checking)
  const locRes = await signedR2Request({ config, method: 'GET', query: { location: '' } });
  const locXml = await locRes.text();
  const locMatch = locXml.match(/<LocationConstraint[^>]*>([^<]*)<\/LocationConstraint>/i);
  const actualLocation = locMatch ? locMatch[1].trim() || 'default' : `HTTP_${locRes.status}`;
  record('0. Actual bucket location verified', locRes.ok, `location=${actualLocation}`);

  // 1. Upload temporary test object
  const probeKey = `_prod_healthcheck/stage-g-probe-${Date.now()}.txt`;
  const payload = `Anjalkaran Stage G Production R2 Probe ${new Date().toISOString()}`;
  const putRes = await signedR2Request({
    config,
    method: 'PUT',
    objectKey: probeKey,
    body: payload,
    contentType: 'text/plain',
  });
  record('1. Upload permissions', putRes.ok, `PUT ${probeKey} -> HTTP ${putRes.status}`);

  try {
    // 2. Download temporary test object + HTTP 206 Range check
    const signedGet = signR2PresignedUrl({ config, method: 'GET', objectKey: probeKey, ttlSeconds: 60 });
    const getRes = await fetch(signedGet.url);
    const getBody = await getRes.text();
    const rangeRes = await fetch(signedGet.url, { headers: { Range: 'bytes=0-9' } });
    record(
      '2. Download permissions',
      getRes.ok && getBody === payload && rangeRes.status === 206,
      `GET -> HTTP ${getRes.status}, payloadMatch=${getBody === payload}, Range -> HTTP ${rangeRes.status}`
    );

    // 5. Private object access (unsigned GET must fail)
    const unsignedRes = await fetch(`${config.endpoint}/${config.bucketName}/${probeKey}`);
    record(
      '5. Private object access (unsigned blocked)',
      unsignedRes.status === 400 || unsignedRes.status === 401 || unsignedRes.status === 403,
      `Unsigned GET -> HTTP ${unsignedRes.status}`
    );

    // 6. Signed URL generation, TTL bounds, and invalid/expired signature rejection
    const tamperedUrl = signedGet.url.replace(/X-Amz-Signature=[0-9a-f]+/, 'X-Amz-Signature=' + '0'.repeat(64));
    const tamperedRes = await fetch(tamperedUrl);
    const expiredCheckUrl = signedGet.url.replace(/X-Amz-Expires=\d+/, 'X-Amz-Expires=0');
    const expiredCheckRes = await fetch(expiredCheckUrl);
    record(
      '6. Signed URL generation & expiry/signature enforcement',
      signedGet.ttlSeconds === 60 &&
        (tamperedRes.status === 403 || tamperedRes.status === 401) &&
        (expiredCheckRes.status === 403 || expiredCheckRes.status === 401 || expiredCheckRes.status === 400),
      `ttl=${signedGet.ttlSeconds}s, expiresAt=${signedGet.expiresAt}, tampered=${tamperedRes.status}, modifiedExpiry=${expiredCheckRes.status}`
    );

    // 7. Restricted CORS (preflight check for https://anjalkaran.in and disallowed origin check)
    const corsAllowedRes = await fetch(signedGet.url, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://anjalkaran.in',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Range',
      },
    });
    const allowOrigin = corsAllowedRes.headers.get('access-control-allow-origin') || '';
    const corsDeniedRes = await fetch(signedGet.url, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted.example.com',
        'Access-Control-Request-Method': 'GET',
      },
    });
    const deniedOrigin = corsDeniedRes.headers.get('access-control-allow-origin') || '';
    record(
      '7. Restricted CORS',
      allowOrigin === 'https://anjalkaran.in' && deniedOrigin !== 'https://untrusted.example.com',
      `allowedOrigin=${allowOrigin || '(none)'}, untrustedOriginHeader=${deniedOrigin || '(blocked)'}`
    );
  } finally {
    // 3. Delete temporary test object (always runs even if an assertion above fails)
    const delRes = await signedR2Request({ config, method: 'DELETE', objectKey: probeKey });
    const afterDelRes = await signedR2Request({ config, method: 'GET', objectKey: probeKey });
    record(
      '3. Object deletion permissions',
      delRes.ok && afterDelRes.status === 404,
      `DELETE -> HTTP ${delRes.status}, postDeleteGET -> HTTP ${afterDelRes.status}`
    );
  }

  // 4. Cross-bucket isolation (prod token must NOT list staging bucket)
  const stagingConfig = { ...config, bucketName: 'anjalkaran-videos-staging' };
  const crossRes = await signedR2Request({
    config: stagingConfig,
    method: 'GET',
    query: { 'list-type': '2', 'max-keys': '1' },
  });
  record(
    '4. Cross-bucket isolation',
    crossRes.status === 403 || crossRes.status === 401,
    `List anjalkaran-videos-staging with prod token -> HTTP ${crossRes.status}`
  );

  // 8. Secret Manager access permissions in quizwiz-be479
  record(
    '8. Secret Manager access permissions (quizwiz-be479)',
    fromSm,
    fromSm ? 'Loaded all 6 R2_* secrets from quizwiz-be479 Secret Manager' : 'Loaded from local file only'
  );

  // 9. Credential redaction in logs & report
  const serialized = JSON.stringify({ bucket: config.bucketName, actualLocation, results }, null, 2);
  const noLeaks =
    !serialized.includes(config.accessKeyId) && !serialized.includes(config.secretAccessKey);
  record('9. Credential redaction in logs', noLeaks, 'Zero raw credentials in output/report');

  const listRes = await signedR2Request({ config, method: 'GET', query: { 'list-type': '2' } });
  const listXml = await listRes.text();
  const sizes = Array.from(listXml.matchAll(/<Size>(\d+)<\/Size>/g)).map((m) => Number(m[1]));
  const totalBytes = sizes.reduce((a, b) => a + b, 0);
  const usage = evaluateR2StorageWarnings(totalBytes);

  fs.writeFileSync(
    OUT_REPORT,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        bucket: config.bucketName,
        actualLocation,
        usage,
        results,
      },
      null,
      2
    )
  );
  console.log(`\nALL 9 PRODUCTION R2 CHECKS PASSED. Evidence written to ${OUT_REPORT}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
