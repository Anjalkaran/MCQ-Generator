import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const STAGING = 'anjalkaran-staging';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchDoc(token: string, docId: string) {
  const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/liveTestBank/${encodeURIComponent(docId)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`GET ${docId} failed: ${res.status}`);
  return (await res.json()) as any;
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const corrReg = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));
  const targetRs = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  const entries = corrReg.entries.filter((e: any) => targetRs.includes(e.registerIndex));
  const docIds = Array.from(new Set<string>(entries.map((e: { uid: string }) => String(e.uid).split('::')[1])));

  const docMap = new Map<string, any[]>();
  for (const id of docIds) {
    const d = await fetchDoc(token, id);
    const parsed = JSON.parse(d.fields?.content?.stringValue || '[]');
    docMap.set(id, Array.isArray(parsed) ? parsed : parsed.mcqs || parsed.questions || []);
  }

  for (const e of entries) {
    const [, docId, idxStr] = String(e.uid).split('::');
    const arr = docMap.get(docId) || [];
    const q = arr[Number(idxStr)] || arr.find((x) => stemNorm(x.question) === stemNorm(e.originalQuestion));
    console.log(`\n[r${e.registerIndex}] ${e.uid}`);
    console.log('  Q:', JSON.stringify(q?.question));
    console.log('  Opts:', JSON.stringify(q?.options));
    console.log('  Ans:', JSON.stringify(q?.correctAnswer));
    console.log('  Expl:', JSON.stringify(q?.explanation || q?.solution || ''));
    console.log('  Reg:', JSON.stringify({ sug: e.suggestedCorrectAnswer, note: e.currentRuleNote, cit: e.officialCitation }));
  }
}

runWithWatchdog(main, 60_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
