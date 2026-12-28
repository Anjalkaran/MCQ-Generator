import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';
import { POSTMAN_BLUEPRINT } from '../../src/lib/exam-blueprints';

const STAGING = 'anjalkaran-staging';

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/syllabusMCQs?pageSize=100&mask.fieldPaths=exam&mask.fieldPaths=topicId&mask.fieldPaths=topicName&mask.fieldPaths=topic&mask.fieldPaths=status&mask.fieldPaths=published${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(30_000) });
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  for (const d of docs) {
    const f = d.fields || {};
    const tid = f.topicId?.stringValue || '';
    const tname = f.topicName?.stringValue || f.topic?.stringValue || '';
    if (/head postman|stamps and seals|POSTMAN-1-/i.test(`${tid} ${tname}`)) {
      console.log(`doc=${d.name.split('/').pop()} | exam=${f.exam?.stringValue} | tid=${tid} | tname=${tname} | status=${f.status?.stringValue} | pub=${f.published?.booleanValue}`);
    }
  }

  // Also print exact generated topicIds for Head Postman & Stamps and Seals in POSTMAN_BLUEPRINT
  POSTMAN_BLUEPRINT.parts.forEach((part: any, pIdx: number) => {
    part.sections.forEach((sec: any, sIdx: number) => {
      (sec.topics || []).forEach((t: any, tIdx: number) => {
        const name = typeof t === 'string' ? t : t.name;
        if (/head postman|stamps and seals/i.test(name)) {
          console.log(`BLUEPRINT: POSTMAN-${pIdx}-${sIdx}-${tIdx} -> ${name}`);
        }
      });
    });
  });
}

runWithWatchdog(main, 45_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
