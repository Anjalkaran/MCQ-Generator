/**
 * STEP 1 INSPECTION:
 * 1. Inspect all 22 FORMAL_EXAM_RESERVED entries in anjalkaran-staging/liveTestBank
 * 2. Inspect registerIndex: 26 (topicMCQs::zcVVMqc35qGNnIP8fD7g::9)
 * 3. Inspect 1,793 SOURCE_UNAVAILABLE distribution across staging collections
 * 4. Inspect 15 statutory corrected MODEL_QUESTIONs for stale TA/HI translations
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const STAGING = 'anjalkaran-staging';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchAllDocs(token: string, col: string) {
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/${col}?pageSize=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`GET ${col} failed: ${res.status}`);
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return docs;
}

function indexDocs(docs: any[]) {
  const map = new Map<string, Array<{ docId: string; idx: number; q: any }>>();
  for (const d of docs) {
    const docId = d.name.split('/').pop();
    const cVal = d.fields?.content?.stringValue;
    if (!cVal) continue;
    try {
      const parsed = JSON.parse(cVal);
      const arr = Array.isArray(parsed) ? parsed : parsed.mcqs || parsed.questions || [];
      arr.forEach((q: any, idx: number) => {
        const n = stemNorm(q.question || q.question_en || '');
        if (!n) return;
        if (!map.has(n)) map.set(n, []);
        map.get(n)!.push({ docId, idx, q });
      });
    } catch {}
  }
  return map;
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const corrReg = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));
  const recon = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'final-reconciliation-28-and-inventory.json'), 'utf8'));

  const [stgLive, stgSyl, stgTopic, stgQb] = await Promise.all([
    fetchAllDocs(token, 'liveTestBank'),
    fetchAllDocs(token, 'syllabusMCQs'),
    fetchAllDocs(token, 'topicMCQs'),
    fetchAllDocs(token, 'questionBank'),
  ]);

  const liveMap = indexDocs(stgLive);
  const sylMap = indexDocs(stgSyl);
  const topicMap = indexDocs(stgTopic);
  const qbMap = indexDocs(stgQb);

  // 1. Inspect 22 FORMAL_EXAM_RESERVED
  const formalEntries = corrReg.entries.filter((e: any) => {
    const r = recon.reconciled28.find((x: any) => x.registerIndex === e.registerIndex);
    return r?.classification === 'FORMAL_EXAM_RESERVED';
  });

  console.log(`\n=== 1. 22 FORMAL_EXAM_RESERVED ENTRIES (${formalEntries.length}) ===`);
  const formalReport: any[] = [];
  for (const e of formalEntries) {
    const n = stemNorm(e.originalQuestion);
    const matches = liveMap.get(n) || [];
    const first = matches[0];
    const hasTa = Boolean(first?.q?.translations?.ta?.question || first?.q?.question_ta);
    const hasHi = Boolean(first?.q?.translations?.hi?.question || first?.q?.question_hi);
    const rec = {
      registerIndex: e.registerIndex,
      uid: e.uid,
      verdict: e.revalidationVerdict,
      historicalPyqPreserved: Boolean(e.historicalPyqPreserved),
      liveMatches: matches.length,
      docId: first?.docId || null,
      liveAnswer: first?.q?.correctAnswer || null,
      originalAnswer: e.originalAnswer,
      suggestedCorrectAnswer: e.suggestedCorrectAnswer,
      officialSourceId: e.officialSourceId,
      officialCitation: e.officialCitation,
      effectiveDate: e.effectiveDate,
      hasTa,
      hasHi,
      currentRuleNote: (e.currentRuleNote || '').slice(0, 140),
    };
    formalReport.push(rec);
    console.log(
      `[r${e.registerIndex}] ${e.uid} | verdict=${e.revalidationVerdict} | hist=${rec.historicalPyqPreserved} | doc=${rec.docId} | liveAns=${JSON.stringify(rec.liveAnswer)} -> sug=${JSON.stringify(rec.suggestedCorrectAnswer)} | ta=${hasTa} hi=${hasHi}`
    );
  }

  // 2. Inspect registerIndex: 26
  const r26 = corrReg.entries.find((e: any) => e.registerIndex === 26);
  const r26Norm = stemNorm(r26.originalQuestion);
  const r26Topic = topicMap.get(r26Norm) || [];
  const r26Syl = sylMap.get(r26Norm) || [];
  console.log(`\n=== 2. registerIndex 26: ${r26.uid} ===`);
  console.log('Register entry:', JSON.stringify(r26, null, 2));
  console.log('topicMCQs matches:', r26Topic.length, r26Topic[0] ? JSON.stringify(r26Topic[0].q, null, 2) : 'NONE');
  console.log('syllabusMCQs matches:', r26Syl.length, r26Syl[0] ? r26Syl[0].docId : 'NONE');

  // 3. Check 1,793 SOURCE_UNAVAILABLE
  const p5aPath = path.join(SCRATCH_DIR, 'phase5a-checkpoint.json');
  let sourceUnavailableIds: any[] = [];
  if (fs.existsSync(p5aPath)) {
    const p5a = JSON.parse(fs.readFileSync(p5aPath, 'utf8'));
    const items = Array.isArray(p5a) ? p5a : Object.values(p5a.results || p5a.items || p5a.records || {});
    console.log(`\n=== 3. phase5a-checkpoint keys=${Object.keys(p5a).join(',')} ===`);
    if (Array.isArray(items)) {
      sourceUnavailableIds = items.filter((x: any) => x && (x.sourceStatus === 'SOURCE_UNAVAILABLE' || x.classification === 'SOURCE_UNAVAILABLE' || x.status === 'SOURCE_UNAVAILABLE'));
    }
  }
  const prodExportPath = path.join(SCRATCH_DIR, 'prod-mcq-export.json');
  const prodExport = fs.existsSync(prodExportPath) ? JSON.parse(fs.readFileSync(prodExportPath, 'utf8')) : null;
  console.log(`phase5a SOURCE_UNAVAILABLE matches=${sourceUnavailableIds.length}, prodExport=${prodExport ? 'exists' : 'missing'}`);

  // Also check phase5-full-audit-checkpoint.json
  const p5FullPath = path.join(SCRATCH_DIR, 'phase5-full-audit-checkpoint.json');
  if (fs.existsSync(p5FullPath)) {
    const p5 = JSON.parse(fs.readFileSync(p5FullPath, 'utf8'));
    console.log('phase5-full-audit-checkpoint keys:', Object.keys(p5).slice(0, 10));
    const vals = Object.values(p5.audited || p5.results || p5.items || {}) as any[];
    const su = vals.filter((x) => x?.sourceUnavailable || x?.status === 'SOURCE_UNAVAILABLE' || x?.auditStatus === 'SOURCE_UNAVAILABLE' || x?.verdict === 'SOURCE_UNAVAILABLE');
    console.log('phase5 audited count:', vals.length, 'SU count:', su.length);
  }

  // 4. Check 15 statutory corrected IDs in syllabusMCQs
  const statIds = new Set([
    'MDL-P6-001', 'MDL-P6-003', 'MDL-P6-004', 'MDL-P6-013', 'MDL-P6-016',
    'MDL-P6-018', 'MDL-P6-020', 'MDL-P6-040', 'MDL-P6-052', 'MDL-P6-053',
    'MDL-P6-056', 'MDL-P6-059', 'MDL-P6W-0001', 'MDL-P6W-0002', 'MDL-P6W-0004',
  ]);
  console.log('\n=== 4. 15 STATUTORY MODEL_QUESTIONs IN STAGING syllabusMCQs ===');
  let foundStat = 0;
  for (const d of stgSyl) {
    const cVal = d.fields?.content?.stringValue;
    if (!cVal) continue;
    try {
      const parsed = JSON.parse(cVal);
      const arr = Array.isArray(parsed) ? parsed : parsed.mcqs || parsed.questions || [];
      for (const q of arr) {
        if (statIds.has(q.id)) {
          foundStat++;
          const taQ = q.translations?.ta?.question || q.question_ta || '';
          const hiQ = q.translations?.hi?.question || q.question_hi || '';
          console.log(`${q.id} in ${d.name.split('/').pop()} | ans=${JSON.stringify(q.correctAnswer)} | ta=${Boolean(taQ)} | hi=${Boolean(hiQ)}`);
        }
      }
    } catch {}
  }
  console.log(`Found ${foundStat}/15 in staging syllabusMCQs`);

  fs.writeFileSync(path.join(SCRATCH_DIR, 'step1-inspection.json'), JSON.stringify({ formalReport, r26 }, null, 2));
}

runWithWatchdog(main, 120_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
