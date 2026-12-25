import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

async function sampleCol(token: string, project: string, col: string) {
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${col}?pageSize=50`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) return { count: 0, fields: [] as string[] };
  const data = (await res.json()) as any;
  const docs = data.documents || [];
  const fields = new Set<string>();
  for (const d of docs) for (const k of Object.keys(d.fields || {})) fields.add(k);
  return { count: docs.length, fields: [...fields].sort() };
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const [prodMcq, prodExam, stgMcq, stgExam, stgLive] = await Promise.all([
    sampleCol(token, 'quizwiz-be479', 'mcqHistory'),
    sampleCol(token, 'quizwiz-be479', 'examHistory'),
    sampleCol(token, 'anjalkaran-staging', 'mcqHistory'),
    sampleCol(token, 'anjalkaran-staging', 'examHistory'),
    sampleCol(token, 'anjalkaran-staging', 'live_tests'),
  ]);
  console.log('PROD mcqHistory sample:', prodMcq);
  console.log('PROD examHistory sample:', prodExam);
  console.log('STAGING mcqHistory sample:', stgMcq);
  console.log('STAGING examHistory sample:', stgExam);
  console.log('STAGING live_tests sample:', stgLive);
}

runWithWatchdog(main, 45_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
