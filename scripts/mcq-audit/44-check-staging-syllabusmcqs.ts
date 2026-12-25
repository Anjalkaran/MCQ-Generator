import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const STAGING = 'anjalkaran-staging';

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/syllabusMCQs?pageSize=100&mask.fieldPaths=exam&mask.fieldPaths=topicId&mask.fieldPaths=topicName&mask.fieldPaths=topic${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`GET syllabusMCQs failed: ${res.status}`);
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  console.log(`Total staging syllabusMCQs docs: ${docs.length}`);
  for (const d of docs) {
    const f = d.fields || {};
    const tname = f.topicName?.stringValue || f.topic?.stringValue || '';
    const tid = f.topicId?.stringValue || '';
    if (/organization|type of post|business hours|payment of postage|packing/i.test(tname)) {
      console.log(`  doc=${d.name.split('/').pop()} | exam=${f.exam?.stringValue} | topicId=${tid} | topicName=${tname}`);
    }
  }

  const orgRes = await fetch(`https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/syllabusMCQs/5ZJheen8MabXlciNram6`, {
    headers: { Authorization: `Bearer ${token}`, Connection: 'close' },
    signal: AbortSignal.timeout(30_000),
  });
  if (orgRes.ok) {
    const orgDoc = (await orgRes.json()) as any;
    const content = orgDoc.fields?.content?.stringValue || '[]';
    const parsed = JSON.parse(content);
    const arr = Array.isArray(parsed) ? parsed : parsed.mcqs || parsed.questions || [];
    console.log(`5ZJheen8MabXlciNram6: contentBytes=${content.length}, mcqCount=${arr.length}, topicId=${orgDoc.fields?.topicId?.stringValue}, topicName=${orgDoc.fields?.topicName?.stringValue}`);
  }
}

runWithWatchdog(main, 45_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
