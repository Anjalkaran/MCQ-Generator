import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const STAGING = 'anjalkaran-staging';
const IDS = [
  'hFco2VmuNaSXDNkfE3ID',
  '7wt0YrRQfeCjbMT4rrmo',
  'AmK4OFCoGfAuM8Hnxc7b',
  '0qLFy9ul6xppCrTcMtUJ',
  '2y6cxFbnLUsnezYRk6p4',
];

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  for (const id of IDS) {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/syllabusMCQs/${id}`,
      { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(30_000) }
    );
    const d = (await res.json()) as any;
    const f = d.fields || {};
    const c = f.content?.stringValue || '[]';
    const p = JSON.parse(c);
    const arr = Array.isArray(p) ? p : p.mcqs || p.questions || [];
    console.log(`${id} | topicId=${f.topicId?.stringValue} | topicName=${f.topicName?.stringValue} | mcqs=${arr.length} | bytes=${c.length}`);
  }
}

runWithWatchdog(main, 30_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
