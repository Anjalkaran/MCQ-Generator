/**
 * LIVE STAGING SYLLABUS AVAILABILITY & 4-EXAM COVERAGE VERIFICATION (web:v21)
 */

import fs from 'fs';
import path from 'path';
import { MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT } from '../../src/lib/exam-blueprints';
import { IP_BLUEPRINT } from '../../src/lib/exam-blueprints-ip';

function loadEnvMap(filePath) {
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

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

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');

  const tCold0 = Date.now();
  const res = await retryFetch(`${baseUrl}/api/syllabus/availability`, {
    headers: { Authorization: basicAuth },
    signal: AbortSignal.timeout(45_000),
  });
  const coldMs = Date.now() - tCold0;
  if (!res.ok) throw new Error(`GET /api/syllabus/availability failed: ${res.status}`);
  const data = await res.json();

  const tWarm0 = Date.now();
  const warmRes = await retryFetch(`${baseUrl}/api/syllabus/availability`, {
    headers: { Authorization: basicAuth },
    signal: AbortSignal.timeout(45_000),
  });
  const warmMs = Date.now() - tWarm0;
  const warmData = await warmRes.json();

  const payloadBytes = Buffer.byteLength(JSON.stringify(data), 'utf8');
  console.log(`COLD GET /api/syllabus/availability: ${res.status} (${data.cacheSource}) in ${coldMs}ms (${payloadBytes} bytes, totalMcqDocs=${data.totalMcqDocs}, deduplicated=${data.deduplicated})`);
  console.log(`WARM GET /api/syllabus/availability: ${warmRes.status} (${warmData.cacheSource}) in ${warmMs}ms`);
  if (!data.deduplicated) throw new Error('Expected deduplicated=true!');
  const serialized = JSON.stringify(data);
  if (serialized.includes('correctAnswer') || serialized.includes('liveTestBank')) {
    throw new Error('Availability API leaked sensitive fields!');
  }

  // Verify the 5 owner-reported Post Office Guide Part I topics
  const pogiTopics = [
    ['MTS-PA-S1-T1', 'Organization of the Department'],
    ['MTS-PA-S1-T2', 'Type of Post Offices'],
    ['MTS-PA-S1-T3', 'Business Hours'],
    ['MTS-PA-S1-T4', 'Payment of postage, stamps and stationery'],
    ['MTS-PA-S1-T5', 'General rules as to packing, sealing and posting manner of affixing Postage stamps'],
  ];

  let allPogiOk = true;
  for (const [tid, tname] of pogiTopics) {
    const b = data.byTopicId?.[tid] || data.byTopicName?.[tname.toLowerCase()];
    const count = b?.mcqCount || 0;
    console.log(`  POGI | ${tid} | ${tname} -> mcqCount=${count}`);
    if (count <= 0) allPogiOk = false;
  }
  if (!allPogiOk) throw new Error('One or more POGI topics reported 0 MCQs!');

  // Verify coverage across all 4 blueprints (MTS, POSTMAN, PA, IP)
  const bps = [
    ['MTS', MTS_BLUEPRINT],
    ['POSTMAN', POSTMAN_BLUEPRINT],
    ['PA', PA_BLUEPRINT],
    ['IP', IP_BLUEPRINT],
  ];

  const coverage = {};
  for (const [exam, bp] of bps) {
    let total = 0;
    let accessible = 0;
    (bp.parts || []).forEach((part, partIdx) => {
      (part.sections || []).forEach((sec, secIdx) => {
        const raw = sec.topics || sec.randomFrom?.topics || [];
        raw.forEach((t, idx) => {
          total++;
          const tid = typeof t === 'string' ? `${exam}-${partIdx}-${secIdx}-${idx}` : t.id || `${exam}-${partIdx}-${secIdx}-${idx}`;
          const tname = (typeof t === 'string' ? t : t.name) || '';
          const tn = tname.trim().toLowerCase();
          const b = (tid && data.byTopicId?.[tid]) || data.byTopicName?.[tn];
          const isSpecial =
            tn.includes('reasoning and analytical ability') ||
            /noting in approx|drafting in approx|draft major penalty charge sheet/.test(tn);
          if (isSpecial || (b && (b.mcqCount > 0 || b.notesCount > 0 || b.videoCount > 0))) {
            accessible++;
          }
        });
      });
    });
    coverage[exam] = { accessible, total };
    console.log(`  COVERAGE | ${exam}: ${accessible}/${total}`);
  }

  if (coverage.MTS.accessible < 25 || coverage.POSTMAN.accessible < 60 || coverage.PA.accessible < 20 || coverage.IP.accessible < 60) {
    throw new Error(`Coverage regression detected: ${JSON.stringify(coverage)}`);
  }

  fs.writeFileSync(
    path.join(process.cwd(), 'scratch', 'mcq-audit', 'step5-syllabus-availability-staging.json'),
    JSON.stringify({ verifiedAt: new Date().toISOString(), coldMs, warmMs, coldSource: data.cacheSource, warmSource: warmData.cacheSource, payloadBytes, totalMcqDocs: data.totalMcqDocs, deduplicated: data.deduplicated, coverage }, null, 2)
  );
  console.log('ALL STAGING SYLLABUS AVAILABILITY CHECKS PASSED.');
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
