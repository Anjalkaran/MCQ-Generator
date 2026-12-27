/**
 * ANJALKARAN ACADEMY 2.0 — STAGE G PRIVATE PILOT UPLOAD & PERFORMANCE BENCHMARK
 *
 * Uploads the 5 owner-approved private pilot assets (+ in-memory WebVTT tracks for HTML5 <video>)
 * to `anjalkaran-videos-prod` (WEUR) without modifying any source files in E:\BRAG-Studio\.
 *
 * Prevents duplicate uploads via HEAD Content-Length check before PUT.
 * Measures real India -> WEUR startup latency, 1080p vs 360p throughput, and HTTP 206 seek latency.
 *
 * Usage:
 *   npx tsx scripts/upload-prod-pilot-lessons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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
  for (const key of SECRET_KEYS) {
    if (process.env[key]) continue;
    const val = execSync(
      `gcloud secrets versions access latest --secret=${key} --project=quizwiz-be479`,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (val) process.env[key] = val;
  }
}

function srtToVtt(srtText) {
  const normalized = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const vttBody = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${vttBody}`;
}

const ASSETS = [
  {
    id: 'a-ep001-mp4',
    localPath:
      'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001-CONCEPT-MASTERY-V5\\ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
    objectKey: 'pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
    contentType: 'video/mp4',
    expectedSha256: 'cb33e32bac8db0ea6b94323514a024f76eaae5efc7042b15093f7899035b2390',
  },
  {
    id: 'a-ep001-srt',
    localPath:
      'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001-CONCEPT-MASTERY-V5\\A_EP001_V5_TAMIL_PILOT.srt',
    objectKey: 'pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.srt',
    contentType: 'text/plain; charset=utf-8',
    expectedSha256: '20ead14035b1196ec3810543168f931883d0bc2fab9e01fd9013fe73e326f618',
    alsoUploadVttKey: 'pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.vtt',
  },
  {
    id: 'b-math-ep002-1080p',
    localPath:
      'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4',
    objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4',
    contentType: 'video/mp4',
    expectedSha256: 'a88450e4cd2defc97acf552dc69ae131c860654a0de2c94e9f8b9d8121fb371e',
  },
  {
    id: 'b-math-ep002-360p',
    localPath:
      'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4',
    objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4',
    contentType: 'video/mp4',
    expectedSha256: '048604f514b9b48c46195e8a9504de1cd2ba3141a1de4d448cefef66359c5b6f',
  },
  {
    id: 'b-math-ep002-srt',
    localPath:
      'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\B-MATH-EP002-BODMAS-SIMPLIFICATION\\stage_c_v2_digital_pen\\B_MATH_EP002_STAGE_C_V2_TA.srt',
    objectKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.srt',
    contentType: 'text/plain; charset=utf-8',
    expectedSha256: '13a16b31ed97629bbd4e9d774ae1e1c285fc3ffe4eee78b37b214aecfe28b983',
    alsoUploadVttKey: 'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.vtt',
  },
];

async function ensureUploaded(config, objectKey, buffer, contentType) {
  const localMd5 = crypto.createHash('md5').update(buffer).digest('hex');
  const headBefore = await signedR2Request({ config, method: 'HEAD', objectKey });
  const existingLen = Number(headBefore.headers.get('content-length') || -1);
  const existingEtag = (headBefore.headers.get('etag') || '').replace(/"/g, '').toLowerCase();
  const isSinglePartEtag = Boolean(existingEtag) && !existingEtag.includes('-');
  if (headBefore.ok && existingLen === buffer.length && isSinglePartEtag && existingEtag === localMd5) {
    return { status: 'SKIPPED_INTEGRITY_VERIFIED', bytes: buffer.length, etag: existingEtag, md5: localMd5 };
  }
  const putRes = await signedR2Request({
    config,
    method: 'PUT',
    objectKey,
    body: buffer,
    contentType,
  });
  if (!putRes.ok) {
    throw new Error(`Upload failed for ${objectKey}: HTTP ${putRes.status}`);
  }
  const headAfter = await signedR2Request({ config, method: 'HEAD', objectKey });
  return {
    status: 'UPLOADED',
    bytes: Number(headAfter.headers.get('content-length') || buffer.length),
    etag: headAfter.headers.get('etag') || '',
  };
}

async function measurePlayback(config, objectKey) {
  const signed = signR2PresignedUrl({ config, method: 'GET', objectKey, ttlSeconds: 300 });
  const t0 = performance.now();
  const startupRes = await fetch(signed.url, { headers: { Range: 'bytes=0-131071' } });
  const chunk1 = await startupRes.arrayBuffer();
  const startupMs = Math.round(performance.now() - t0);

  const tSeek0 = performance.now();
  const seekRes = await fetch(signed.url, { headers: { Range: 'bytes=1048576-1310719' } });
  const chunk2 = await seekRes.arrayBuffer();
  const seekMs = Math.round(performance.now() - tSeek0);

  return {
    objectKey,
    startupHttpStatus: startupRes.status,
    startupBytes: chunk1.byteLength,
    startupLatencyMs: startupMs,
    seekHttpStatus: seekRes.status,
    seekBytes: chunk2.byteLength,
    seekLatencyMs: seekMs,
  };
}

async function main() {
  loadFromSecretManager();
  const config = getR2Config();
  if (!config || config.bucketName !== 'anjalkaran-videos-prod') {
    throw new Error('Production R2 config for anjalkaran-videos-prod not available.');
  }

  const uploadResults = [];
  for (const asset of ASSETS) {
    const buf = fs.readFileSync(asset.localPath);
    const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
    if (actualSha !== asset.expectedSha256) {
      throw new Error(`Checksum mismatch for ${asset.localPath}: ${actualSha} !== ${asset.expectedSha256}`);
    }
    const res = await ensureUploaded(config, asset.objectKey, buf, asset.contentType);
    uploadResults.push({ id: asset.id, objectKey: asset.objectKey, sha256: actualSha, ...res });
    console.log(`${res.status} | ${asset.objectKey} (${res.bytes} B, sha256=${actualSha.slice(0, 12)}...)`);

    if (asset.alsoUploadVttKey) {
      const vttBuf = Buffer.from(srtToVtt(buf.toString('utf8')), 'utf8');
      const vttRes = await ensureUploaded(config, asset.alsoUploadVttKey, vttBuf, 'text/vtt; charset=utf-8');
      uploadResults.push({
        id: `${asset.id}-vtt`,
        objectKey: asset.alsoUploadVttKey,
        sha256: crypto.createHash('sha256').update(vttBuf).digest('hex'),
        ...vttRes,
      });
      console.log(`${vttRes.status} | ${asset.alsoUploadVttKey} (${vttRes.bytes} B)`);
    }
  }

  // Measure real India -> WEUR R2 Range startup & seek performance for all 3 MP4 objects
  const benchmarks = [];
  for (const key of [
    'pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
    'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4',
    'pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4',
  ]) {
    const b = await measurePlayback(config, key);
    benchmarks.push(b);
    console.log(`PERF | ${key} -> startup=${b.startupLatencyMs}ms (HTTP ${b.startupHttpStatus}), seek=${b.seekLatencyMs}ms (HTTP ${b.seekHttpStatus})`);
  }

  // Aggregate bucket storage check
  const listRes = await signedR2Request({ config, method: 'GET', query: { 'list-type': '2' } });
  const listXml = await listRes.text();
  const sizes = Array.from(listXml.matchAll(/<Size>(\d+)<\/Size>/g)).map((m) => Number(m[1]));
  const totalBytes = sizes.reduce((a, b) => a + b, 0);
  const storageUsage = evaluateR2StorageWarnings(totalBytes);

  const outPath = path.join(process.cwd(), 'docs', 'academy-v2', 'ANJALKARAN_STAGE_G_PILOT_UPLOAD_EVIDENCE.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify({ timestamp: new Date().toISOString(), bucket: config.bucketName, uploadResults, benchmarks, storageUsage }, null, 2)
  );
  console.log(`\nSTORAGE: ${totalBytes} bytes (${storageUsage.totalDecimalGB} GB, ${storageUsage.warningLevel})`);
  console.log(`EVIDENCE: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
