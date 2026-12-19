/**
 * ANJALKARAN ACADEMY 2.0 — CLOUDFLARE R2 LIVE CONNECTION & 1-VIDEO PILOT TEST
 *
 * Loads credentials strictly from gitignored `.env.r2.local` (or process.env).
 * NEVER prints secret values or complete signed URLs!
 *
 * Usage:
 *   npx tsx scripts/test-r2-live.mjs               # Runs full 9-point R2 connection test
 *   npx tsx scripts/test-r2-live.mjs --upload-pilot # Also uploads A-EP001 Tamil masterclass to staging-pilot/a-ep001-ta.mp4
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  getR2Config,
  signR2PresignedUrl,
  signedR2Request,
  evaluateR2StorageWarnings,
} from '../src/lib/video/r2-client';

function loadEnvFile(filePath: string) {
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

const PILOT_MP4 =
  'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001\\masterclasses\\ANJALKARAN_A_EP001_MASTERCLASS_TA.mp4';
const PILOT_KEY = 'staging-pilot/a-ep001-ta.mp4';
const OUT_REPORT = path.join(process.cwd(), 'docs', 'academy-v2', '110_R2_LIVE_TEST_EVIDENCE.json');

async function main() {
  loadEnvFile(path.join(process.cwd(), '.env.r2.local'));
  const uploadPilot = process.argv.includes('--upload-pilot');

  const config = getR2Config();
  if (!config) {
    console.error(
      'BLOCKED: R2 credentials not found. Run `.\\scripts\\configure-r2-local.ps1` in your local terminal to enter R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY safely into .env.r2.local.'
    );
    process.exit(2);
  }

  const results: { step: string; status: 'PASS' | 'FAIL'; detail: string }[] = [];
  const check = (step: string, ok: boolean, detail: string) => {
    results.push({ step, status: ok ? 'PASS' : 'FAIL', detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${step} — ${detail}`);
    if (!ok) throw new Error(`R2 check failed: ${step} (${detail})`);
  };

  check(
    'Account-level R2_ENDPOINT validated (no bucket appended)',
    !config.endpoint.includes(config.bucketName),
    `bucket=${config.bucketName}, ttl=${config.signedUrlTtlSeconds}s`
  );

  // 1. List objects & calculate current storage usage
  const listRes = await signedR2Request({ config, method: 'GET', query: { 'list-type': '2' } });
  const listXml = await listRes.text();
  check('Authenticate & list staging bucket objects', listRes.ok, `HTTP ${listRes.status}`);

  const sizeMatches = Array.from(listXml.matchAll(/<Size>(\d+)<\/Size>/g)).map((m) => Number(m[1]));
  const totalBytesBefore = sizeMatches.reduce((a, b) => a + b, 0);
  const storageStatus = evaluateR2StorageWarnings(totalBytesBefore);
  console.log(`STORAGE: ${storageStatus.totalGB} GB (${storageStatus.warningLevel}) — ${storageStatus.message}`);

  // 2. Upload temporary test object
  const tempKey = `_staging_healthcheck/r2-probe-${Date.now()}.txt`;
  const probePayload = `Anjalkaran Academy 2.0 R2 Staging Probe ${new Date().toISOString()}`;
  const putRes = await signedR2Request({
    config,
    method: 'PUT',
    objectKey: tempKey,
    body: probePayload,
    contentType: 'text/plain',
  });
  check('Upload temporary test object', putRes.ok, `HTTP ${putRes.status} key=${tempKey}`);

  try {
    // 3. Verify metadata via HeadObject
    const headRes = await signedR2Request({ config, method: 'HEAD', objectKey: tempKey });
    const contentLen = Number(headRes.headers.get('content-length') || 0);
    check(
      'Verify object metadata (HEAD)',
      headRes.ok && contentLen === Buffer.byteLength(probePayload),
      `HTTP ${headRes.status}, bytes=${contentLen}, etag=${headRes.headers.get('etag') || 'n/a'}`
    );

    // 4. Generate short-lived signed GET URL & verify authorized retrieval + Range request
    const signedGet = signR2PresignedUrl({ config, method: 'GET', objectKey: tempKey });
    const getRes = await fetch(signedGet.url);
    const getText = await getRes.text();
    check(
      'Authorized signed GET retrieval',
      getRes.ok && getText === probePayload,
      `HTTP ${getRes.status}, expiresAt=${signedGet.expiresAt} (signed URL redacted)`
    );

    const rangeRes = await fetch(signedGet.url, { headers: { Range: 'bytes=0-9' } });
    check(
      'HTTP Range request support (206 Partial Content)',
      rangeRes.status === 206,
      `HTTP ${rangeRes.status}, Content-Range=${rangeRes.headers.get('content-range') || 'n/a'}`
    );

    // 5. Verify unsigned direct access is DENIED
    const unsignedUrl = `${config.endpoint}/${config.bucketName}/${tempKey}`;
    const unsignedRes = await fetch(unsignedUrl);
    check(
      'Unsigned direct bucket access DENIED',
      unsignedRes.status === 400 || unsignedRes.status === 403,
      `HTTP ${unsignedRes.status}`
    );
  } finally {
    // 6. Delete ONLY the temporary test object
    const delRes = await signedR2Request({ config, method: 'DELETE', objectKey: tempKey });
    check('Delete temporary test object', delRes.status === 204 || delRes.ok, `HTTP ${delRes.status}`);
  }

  let pilotResult: any = null;
  if (uploadPilot) {
    console.log('\n--- Uploading Single Staging Pilot Video (A-EP001 Tamil Masterclass) ---');
    const mp4Buf = fs.readFileSync(PILOT_MP4);
    const signedPut = signR2PresignedUrl({ config, method: 'PUT', objectKey: PILOT_KEY, ttlSeconds: 900 });
    const upRes = await fetch(signedPut.url, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4' },
      body: mp4Buf,
    });
    check(
      'Upload A-EP001 Tamil pilot video via presigned PUT',
      upRes.ok,
      `HTTP ${upRes.status}, key=${PILOT_KEY}, sizeMB=${(mp4Buf.length / (1024 * 1024)).toFixed(2)}`
    );

    const headPilot = await signedR2Request({ config, method: 'HEAD', objectKey: PILOT_KEY });
    const signedPilotGet = signR2PresignedUrl({ config, method: 'GET', objectKey: PILOT_KEY });
    const rangePilot = await fetch(signedPilotGet.url, { headers: { Range: 'bytes=0-1048575' } });
    check(
      'Verify pilot MP4 HTTP Range seek (first 1 MB)',
      headPilot.ok && rangePilot.status === 206,
      `HEAD=${headPilot.status}, Range=${rangePilot.status}, Content-Range=${rangePilot.headers.get('content-range')}`
    );

    pilotResult = {
      objectKey: PILOT_KEY,
      sizeBytes: mp4Buf.length,
      sizeMB: Number((mp4Buf.length / (1024 * 1024)).toFixed(2)),
      storageWarningAfterUpload: evaluateR2StorageWarnings(totalBytesBefore + mp4Buf.length),
    };
  }

  const report = {
    generatedAt: new Date().toISOString(),
    bucketName: config.bucketName,
    signedUrlTtlSeconds: config.signedUrlTtlSeconds,
    storageStatusBefore: storageStatus,
    checks: results,
    pilotUpload: pilotResult,
    secretsRedacted: true,
  };
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));
  console.log(`\nR2 LIVE TEST COMPLETE (${results.length}/${results.length} PASS). Evidence saved to ${OUT_REPORT}`);
}

main().catch((err) => {
  console.error('R2 live test failed:', err.message || err);
  process.exit(1);
});
