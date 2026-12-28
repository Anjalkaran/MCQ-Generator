/**
 * ANJALKARAN ACADEMY 2.0 — STAGE G FULL SHA-256 INTEGRITY VERIFICATION (7/7)
 *
 * Streams every uploaded object from `anjalkaran-videos-prod` (WEUR) and computes its
 * complete SHA-256 digest against the local source file in E:\BRAG-Studio\ (or in-memory VTT).
 *
 * Usage:
 *   npx tsx scripts/verify-prod-r2-integrity.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { getR2Config, signedR2Request } from '../src/lib/video/r2-client';

const SECRET_KEYS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_ENDPOINT',
  'R2_SIGNED_URL_TTL_SECONDS',
];

function loadFromSecretManager() {
  for (const key of SECRET_KEYS) {
    if (process.env[key]) continue;
    const val = execSync(
      `gcloud secrets versions access latest --secret=${key} --project=quizwiz-be479`,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (val) process.env[key] = val;
  }
}

function srtToVtt(srtText: string) {
  const normalized = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const vttBody = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${vttBody}`;
}

async function main() {
  loadFromSecretManager();
  const config = getR2Config();
  if (!config || config.bucketName !== 'anjalkaran-videos-prod') {
    throw new Error('Production R2 config for anjalkaran-videos-prod not available.');
  }

  const aSrtPath =
    'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001-CONCEPT-MASTERY-V5\\A_EP001_V5_TAMIL_PILOT.srt';
  const bSrtPath =
    'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_TA.srt';

  const targets = [
    {
      objectKey: 'pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
      expectedBuffer: fs.readFileSync(
        'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001-CONCEPT-MASTERY-V5\\ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4'
      ),
    },
    {
      objectKey: 'pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.srt',
      expectedBuffer: fs.readFileSync(aSrtPath),
    },
    {
      objectKey: 'pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.vtt',
      expectedBuffer: Buffer.from(srtToVtt(fs.readFileSync(aSrtPath, 'utf8')), 'utf8'),
    },
    {
      objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4',
      expectedBuffer: fs.readFileSync(
        'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4'
      ),
    },
    {
      objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4',
      expectedBuffer: fs.readFileSync(
        'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4'
      ),
    },
    {
      objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.srt',
      expectedBuffer: fs.readFileSync(bSrtPath),
    },
    {
      objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.vtt',
      expectedBuffer: Buffer.from(srtToVtt(fs.readFileSync(bSrtPath, 'utf8')), 'utf8'),
    },
  ];

  const results = [];
  for (const t of targets) {
    const localSha256 = crypto.createHash('sha256').update(t.expectedBuffer).digest('hex');
    const localMd5 = crypto.createHash('md5').update(t.expectedBuffer).digest('hex');
    const res = await signedR2Request({ config, method: 'GET', objectKey: t.objectKey });
    if (!res.ok) throw new Error(`Failed GET ${t.objectKey}: HTTP ${res.status}`);
    const remoteBuf = Buffer.from(await res.arrayBuffer());
    const remoteSha256 = crypto.createHash('sha256').update(remoteBuf).digest('hex');
    const match = localSha256 === remoteSha256 && t.expectedBuffer.length === remoteBuf.length;
    if (!match) throw new Error(`SHA-256 mismatch on ${t.objectKey}`);
    results.push({
      objectKey: t.objectKey,
      bytes: remoteBuf.length,
      localSha256,
      remoteSha256,
      localMd5,
      etag: res.headers.get('etag') || '',
      status: 'PASS',
    });
    console.log(`PASS | ${t.objectKey} | bytes=${remoteBuf.length} | sha256=${remoteSha256}`);
  }

  const outPath = path.join(
    process.cwd(),
    'docs',
    'academy-v2',
    'ANJALKARAN_STAGE_G_SHA256_INTEGRITY_EVIDENCE.json'
  );
  fs.writeFileSync(outPath, JSON.stringify({ timestamp: new Date().toISOString(), count: results.length, results }, null, 2));
  console.log(`\nALL ${results.length}/7 OBJECTS SHA-256 VERIFIED. Evidence: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
