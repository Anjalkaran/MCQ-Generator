/**
 * ANJALKARAN ACADEMY 2.0 — STAGE G PRODUCTION R2 VALIDATION SUITE
 *
 * Loads credentials strictly from gitignored `.env.r2.prod.local` (or process.env).
 * NEVER prints secret values or complete signed URLs!
 *
 * Verifies all 9 Stage G Section 3 checks:
 *   1. Upload permissions
 *   2. Download permissions
 *   3. Object deletion permissions
 *   4. Cross-bucket isolation (cannot access anjalkaran-videos-staging)
 *   5. Private object access (unsigned GET rejected)
 *   6. Signed URL generation and expiry
 *   7. Restricted CORS (https://anjalkaran.in)
 *   8. Secret Manager access permissions on quizwiz-be479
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
  const envLoaded = loadEnvFile(path.join(process.cwd(), '.env.r2.prod.local'));
  const config = getR2Config();
  if (!envLoaded || !config || config.bucketName !== 'anjalkaran-videos-prod') {
    console.error(
      'BLOCKED_BY_EXTERNAL_CREDENTIAL: Production R2 credentials for anjalkaran-videos-prod not found in .env.r2.prod.local.\n' +
        'Owner action required: create anjalkaran-videos-prod + scoped token in Cloudflare Dashboard, then run .\\scripts\\configure-r2-prod.ps1.'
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

  // 1. Upload permissions
  const probeKey = `_prod_healthcheck/stage-g-probe-${Date.now()}.txt`;
  const payload = `Anjalkaran Stage G Production R2 Probe ${new Date().toISOString()}`;
  const putRes = await signedR2Request({
    config,
    method: 'PUT',
    key: probeKey,
    body: payload,
    headers: { 'content-type': 'text/plain' },
  });
  record('1. Upload permissions', putRes.ok, `PUT ${probeKey} -> HTTP ${putRes.status}`);

  // 2. Download permissions
  const getRes = await signedR2Request({ config, method: 'GET', key: probeKey });
  const getBody = await getRes.text();
  record(
    '2. Download permissions',
    getRes.ok && getBody === payload,
    `GET ${probeKey} -> HTTP ${getRes.status}, payloadMatch=${getBody === payload}`
  );

  // 5. Private object access (unsigned GET must fail)
  const unsignedRes = await fetch(`${config.endpoint}/${config.bucketName}/${probeKey}`);
  record(
    '5. Private object access (unsigned blocked)',
    unsignedRes.status === 401 || unsignedRes.status === 403,
    `Unsigned GET -> HTTP ${unsignedRes.status}`
  );

  // 6. Signed URL generation and expiry (short 2s TTL)
  const shortUrl = signR2PresignedUrl({ config, method: 'GET', key: probeKey, expiresInSeconds: 2 });
  const immediateRes = await fetch(shortUrl);
  const immediateOk = immediateRes.ok && (await immediateRes.text()) === payload;
  await new Promise((r) => setTimeout(r, 3500));
  const expiredRes = await fetch(shortUrl);
  record(
    '6. Signed URL generation and expiry',
    immediateOk && (expiredRes.status === 403 || expiredRes.status === 401),
    `immediate=${immediateRes.status}, afterExpiry=${expiredRes.status}`
  );

  // 7. Restricted CORS (preflight check for https://anjalkaran.in)
  const corsRes = await fetch(shortUrl, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://anjalkaran.in',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'Range',
    },
  });
  const allowOrigin = corsRes.headers.get('access-control-allow-origin') || '';
  record(
    '7. Restricted CORS',
    allowOrigin === 'https://anjalkaran.in',
    `OPTIONS Origin=https://anjalkaran.in -> HTTP ${corsRes.status}, ACAO=${allowOrigin || '(none)'}`
  );

  // 3. Object deletion permissions
  const delRes = await signedR2Request({ config, method: 'DELETE', key: probeKey });
  const afterDelRes = await signedR2Request({ config, method: 'GET', key: probeKey });
  record(
    '3. Object deletion permissions',
    delRes.ok && afterDelRes.status === 404,
    `DELETE -> HTTP ${delRes.status}, postDeleteGET -> HTTP ${afterDelRes.status}`
  );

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
  let secretNames = '';
  try {
    secretNames = execSync(
      'gcloud secrets list --project=quizwiz-be479 --filter="name~R2_" --format="value(name)"',
      { encoding: 'utf8' }
    ).trim();
  } catch (err) {
    secretNames = '';
  }
  const requiredSecrets = [
    'R2_ACCOUNT_ID',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET_NAME',
    'R2_ENDPOINT',
  ];
  const presentSecrets = secretNames.split(/\r?\n/).filter(Boolean);
  const allSecretsPresent = requiredSecrets.every((s) => presentSecrets.includes(s));
  record(
    '8. Secret Manager access permissions (quizwiz-be479)',
    allSecretsPresent,
    `found=${presentSecrets.join(',') || '(none)'}`
  );

  // 9. Credential redaction in logs & report
  const serialized = JSON.stringify({ bucket: config.bucketName, results }, null, 2);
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
