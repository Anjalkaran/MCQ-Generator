import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  getR2Config,
  signedR2Request,
  signR2PresignedUrl,
  evaluateR2StorageWarnings,
} from '../src/lib/video/r2-client';

const ROOT = 'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001';
const REPORT_PATH = path.join(process.cwd(), 'docs', 'academy-v2', '115_R2_TRILINGUAL_UPLOAD_EVIDENCE.json');

function loadR2Env() {
  const envFile = path.join(process.cwd(), '.env.r2.local');
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m && !process.env[m[1].trim()]) {
      process.env[m[1].trim()] = m[2].trim();
    }
  }
}

function srtToVtt(srtText) {
  return 'WEBVTT\n\n' + srtText.replace(/\r\n/g, '\n').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').trim() + '\n';
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function listBucketObjects(config) {
  const res = await signedR2Request({ config, method: 'GET', query: { 'list-type': '2' } });
  const xml = await res.text();
  if (!res.ok) throw new Error(`ListObjects failed: HTTP ${res.status}`);
  const objs = [];
  const regex = /<Contents>([\s\S]*?)<\/Contents>/g;
  let m;
  while ((m = regex.exec(xml)) !== null) {
    const block = m[1];
    const key = (block.match(/<Key>(.*?)<\/Key>/) || [])[1];
    const size = Number((block.match(/<Size>(\d+)<\/Size>/) || [])[1] || 0);
    const etag = (block.match(/<ETag>(.*?)<\/ETag>/) || [])[1]?.replace(/&quot;|"/g, '');
    if (key) objs.push({ key, size, etag });
  }
  return objs;
}

async function uploadViaPresignedPut(config, objectKey, buffer, contentType) {
  const presigned = signR2PresignedUrl({ config, method: 'PUT', objectKey, ttlSeconds: 900 });
  const res = await fetch(presigned.url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'Content-Length': String(buffer.length) },
    body: buffer,
  });
  if (!res.ok) throw new Error(`Upload ${objectKey} failed: HTTP ${res.status}`);
  const headRes = await signedR2Request({ config, method: 'HEAD', objectKey });
  const contentLength = Number(headRes.headers.get('content-length') || 0);
  const etag = (headRes.headers.get('etag') || '').replace(/"/g, '');
  if (!headRes.ok || contentLength !== buffer.length) {
    throw new Error(`HEAD verification failed for ${objectKey}: HTTP ${headRes.status}, len=${contentLength} vs ${buffer.length}`);
  }
  return { httpStatus: res.status, headStatus: headRes.status, sizeBytes: contentLength, etag };
}

async function main() {
  loadR2Env();
  const config = getR2Config();
  if (!config) throw new Error('R2 config missing from .env.r2.local');

  const results = [];

  // 1. Verify & REUSE existing Tamil pilot object (no duplicate upload!)
  const taLocalPath = path.join(ROOT, 'masterclasses', 'ANJALKARAN_A_EP001_MASTERCLASS_TA.mp4');
  const taLocalBytes = fs.statSync(taLocalPath).size;
  const taSha256 = sha256File(taLocalPath);
  const taHead = await signedR2Request({ config, method: 'HEAD', objectKey: 'staging-pilot/a-ep001-ta.mp4' });
  const taRemoteBytes = Number(taHead.headers.get('content-length') || 0);
  const taEtag = (taHead.headers.get('etag') || '').replace(/"/g, '');
  if (!taHead.ok || taRemoteBytes !== taLocalBytes) {
    throw new Error(`Tamil pilot object mismatch: remote=${taRemoteBytes} vs local=${taLocalBytes}`);
  }
  results.push({
    language: 'Tamil',
    action: 'REUSED_EXISTING_VERIFIED_OBJECT',
    objectKey: 'staging-pilot/a-ep001-ta.mp4',
    sizeBytes: taRemoteBytes,
    sizeMB_decimal: Number((taRemoteBytes / 1e6).toFixed(2)),
    sizeMiB_binary: Number((taRemoteBytes / (1024 * 1024)).toFixed(2)),
    localSha256: taSha256,
    r2Etag: taEtag,
    status: 'PASS — LIVE R2',
  });
  console.log(`PASS — REUSED Tamil pilot object: staging-pilot/a-ep001-ta.mp4 (${taRemoteBytes} bytes, ETag=${taEtag})`);

  // 2. Upload English & Hindi masterclasses (skip if already identical size on R2)
  const toUpload = [
    { language: 'English', localPath: path.join(ROOT, 'masterclasses', 'ANJALKARAN_A_EP001_MASTERCLASS_EN.mp4'), objectKey: 'staging-pilot/a-ep001-en.mp4' },
    { language: 'Hindi', localPath: path.join(ROOT, 'masterclasses', 'ANJALKARAN_A_EP001_MASTERCLASS_HI.mp4'), objectKey: 'staging-pilot/a-ep001-hi.mp4' },
  ];

  for (const item of toUpload) {
    const buf = fs.readFileSync(item.localPath);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const existingHead = await signedR2Request({ config, method: 'HEAD', objectKey: item.objectKey });
    const existingLen = Number(existingHead.headers.get('content-length') || 0);
    if (existingHead.ok && existingLen === buf.length) {
      results.push({
        language: item.language,
        action: 'REUSED_EXISTING_VERIFIED_OBJECT',
        objectKey: item.objectKey,
        sizeBytes: existingLen,
        sizeMB_decimal: Number((existingLen / 1e6).toFixed(2)),
        sizeMiB_binary: Number((existingLen / (1024 * 1024)).toFixed(2)),
        localSha256: sha256,
        r2Etag: (existingHead.headers.get('etag') || '').replace(/"/g, ''),
        status: 'PASS — LIVE R2',
      });
      console.log(`PASS — REUSED ${item.language}: ${item.objectKey} (${existingLen} bytes)`);
    } else {
      console.log(`Uploading ${item.language} (${(buf.length / 1e6).toFixed(2)} MB) to ${item.objectKey}...`);
      const up = await uploadViaPresignedPut(config, item.objectKey, buf, 'video/mp4');
      // Verify Range 206 seek on uploaded video
      const signedGet = signR2PresignedUrl({ config, method: 'GET', objectKey: item.objectKey, ttlSeconds: 300 });
      const rangeRes = await fetch(signedGet.url, { headers: { Range: 'bytes=0-1048575' } });
      if (rangeRes.status !== 206) throw new Error(`Range 206 failed for ${item.objectKey}: HTTP ${rangeRes.status}`);
      results.push({
        language: item.language,
        action: 'UPLOADED_AND_VERIFIED',
        objectKey: item.objectKey,
        sizeBytes: up.sizeBytes,
        sizeMB_decimal: Number((up.sizeBytes / 1e6).toFixed(2)),
        sizeMiB_binary: Number((up.sizeBytes / (1024 * 1024)).toFixed(2)),
        localSha256: sha256,
        r2Etag: up.etag,
        range206Status: rangeRes.status,
        contentRange: rangeRes.headers.get('content-range'),
        status: 'PASS — LIVE R2',
      });
      console.log(`PASS — UPLOADED ${item.language}: ${item.objectKey} (${up.sizeBytes} bytes, Range=206)`);
    }
  }

  // 3. Convert & upload 3 WebVTT subtitle files for native HTML5 <track> playback
  const subs = [
    { language: 'English', srt: 'ANJALKARAN_A_EP001_EN.srt', key: 'staging-pilot/subtitles/a-ep001-en.vtt' },
    { language: 'Hindi', srt: 'ANJALKARAN_A_EP001_HI.srt', key: 'staging-pilot/subtitles/a-ep001-hi.vtt' },
    { language: 'Tamil', srt: 'ANJALKARAN_A_EP001_TA.srt', key: 'staging-pilot/subtitles/a-ep001-ta.vtt' },
  ];
  const subtitleResults = [];
  for (const s of subs) {
    const srtPath = path.join(ROOT, 'subtitles', s.srt);
    const vttBuf = Buffer.from(srtToVtt(fs.readFileSync(srtPath, 'utf8')), 'utf8');
    const up = await uploadViaPresignedPut(config, s.key, vttBuf, 'text/vtt; charset=utf-8');
    subtitleResults.push({ language: s.language, objectKey: s.key, sizeBytes: up.sizeBytes, status: 'PASS — LIVE R2' });
    console.log(`PASS — UPLOADED subtitle ${s.language}: ${s.key} (${up.sizeBytes} bytes)`);
  }

  // 4. Compute exact total bucket storage usage (decimal GB & binary GiB)
  const allObjs = await listBucketObjects(config);
  const totalBytes = allObjs.reduce((acc, o) => acc + o.size, 0);
  const storageWarning = evaluateR2StorageWarnings(totalBytes);

  const evidence = {
    generatedAt: new Date().toISOString(),
    bucketName: config.bucketName,
    realAEp001StatusPreserved: 'DRAFT (PENDING_FINAL_OWNER_PUBLICATION_APPROVAL)',
    videos: results,
    subtitles: subtitleResults,
    bucketInventory: {
      objectCount: allObjs.length,
      totalBytes,
      storageWarning,
    },
    secretsAndSignedUrlsRedacted: true,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(evidence, null, 2));
  console.log(`\nTRILINGUAL A-EP001 R2 UPLOAD COMPLETE: ${storageWarning.totalDecimalGB} GB decimal / ${storageWarning.totalBinaryGiB} GiB binary (${allObjs.length} objects).`);
}

main().catch((e) => {
  console.error('Trilingual R2 upload failed:', e);
  process.exit(1);
});
