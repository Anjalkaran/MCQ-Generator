import fs from 'fs';
import path from 'path';
import { POSTMAN_BLUEPRINT } from '../../src/lib/exam-blueprints';
import { IP_BLUEPRINT } from '../../src/lib/exam-blueprints-ip';

function loadEnvMap(filePath: string) {
  const map: Record<string, string> = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#][^=]+)=(.*)$/);
    if (m) map[m[1].trim()] = m[2].trim();
  }
  return map;
}

async function main() {
  const cfg = loadEnvMap(path.join(process.cwd(), '.staging-cloud-access.local'));
  const baseUrl = (cfg.STAGING_URL || 'https://anjalkaran-staging.web.app').replace(/\/$/, '');
  const basicAuth = 'Basic ' + Buffer.from(`${cfg.STAGING_BASIC_AUTH_USER}:${cfg.STAGING_BASIC_AUTH_PASS}`).toString('base64');

  const res = await fetch(`${baseUrl}/api/syllabus/availability`, {
    headers: { Authorization: basicAuth },
    signal: AbortSignal.timeout(45_000),
  });
  const data = (await res.json()) as any;

  console.log('=== POSTMAN MISSING TOPICS ===');
  for (const part of POSTMAN_BLUEPRINT.parts || []) {
    for (const sec of part.sections || []) {
      const raw = sec.topics || (sec as any).randomFrom?.topics || [];
      for (const t of raw) {
        const tid = typeof t === 'string' ? '' : t.id || '';
        const tname = (typeof t === 'string' ? t : t.name) || '';
        const tn = tname.trim().toLowerCase();
        const b = (tid && data.byTopicId?.[tid]) || data.byTopicName?.[tn];
        if (!b || (b.mcqCount === 0 && b.notesCount === 0 && b.videoCount === 0)) {
          console.log(`  MISSING POSTMAN | sec=${sec.sectionName} | id=${tid} | name=${tname}`);
        }
      }
    }
  }

  console.log('\n=== IP TOPICS WITH AVAILABILITY ===');
  let ipAvail = 0;
  for (const part of IP_BLUEPRINT.parts || []) {
    for (const sec of part.sections || []) {
      const raw = sec.topics || (sec as any).randomFrom?.topics || [];
      for (const t of raw) {
        const tid = typeof t === 'string' ? '' : t.id || '';
        const tname = (typeof t === 'string' ? t : t.name) || '';
        const tn = tname.trim().toLowerCase();
        const b = (tid && data.byTopicId?.[tid]) || data.byTopicName?.[tn];
        const isSpecial = /noting in approx|drafting in approx|draft major penalty charge sheet/.test(tn);
        if (isSpecial || (b && (b.mcqCount > 0 || b.notesCount > 0 || b.videoCount > 0))) {
          ipAvail++;
        } else {
          console.log(`  GAP IP | id=${tid} | name=${tname}`);
        }
      }
    }
  }
  console.log(`IP accessible total: ${ipAvail}`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
