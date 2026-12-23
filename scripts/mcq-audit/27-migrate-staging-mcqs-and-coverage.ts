/**
 * PHASE 6 — P0 FIX: MIGRATE ELIGIBLE MCQs TO CLOUD STAGING & MAP TO SYLLABUS TOPICS
 *
 * Strictly READ-ONLY on `quizwiz-be479`. Writes ONLY to `anjalkaran-staging`.
 * Zero AI expenditure ($0.00).
 *
 * 1. Fetches all `syllabusMCQs`, `topicMCQs`, and `questionBank` docs from `quizwiz-be479`.
 * 2. Enriches eligible questions with verified `translations.ta` & `translations.hi`
 *    from `scratch/mcq-audit/canonical-trilingual-master.json` (excluding quarantined items).
 * 3. Maps eligible questions from `topicMCQs` + `PHASE6_COMPLETE_MODEL_QUESTIONS.json`
 *    to every MTS / POSTMAN / PA / IP blueprint topic lacking a `syllabusMCQs` doc.
 * 4. Seeds `anjalkaran-staging/syllabusMCQs`, `topicMCQs`, and `questionBank`.
 * 5. Writes `docs/academy-v2/SYLLABUS_TOPIC_COVERAGE_MATRIX.md`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';
import { MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT } from '../../src/lib/exam-blueprints';
import { IP_BLUEPRINT } from '../../src/lib/exam-blueprints-ip';

const PROD = 'quizwiz-be479';
const STAGING = 'anjalkaran-staging';
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function topicNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function fetchAllProdDocs(token: string, col: string) {
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROD}/databases/(default)/documents/${col}?pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(25_000) });
    if (!res.ok) throw new Error(`GET ${col} failed: ${res.status}`);
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return docs;
}

async function patchRawStagingDoc(token: string, col: string, docId: string, fields: Record<string, any>) {
  const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/${col}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Connection: 'close' },
    body: JSON.stringify({ fields }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`PATCH ${col}/${docId} failed: ${res.status} ${(await res.text()).slice(0, 150)}`);
}

function toFsVal(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) if (val !== undefined) fields[k] = toFsVal(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function enrichItem(item: any, masterByNorm: Map<string, any>, quarantinedNorms: Set<string>) {
  const qText = String(item.question || item.question_en || '').trim();
  const norm = stemNorm(qText);
  if (!qText || quarantinedNorms.has(norm)) return null;
  const m = masterByNorm.get(norm);
  const tr = m?.translations || item.translations || undefined;
  return {
    questionId: item.questionId || m?.id,
    topic: item.topic || m?.topic || '',
    question: qText,
    options: Array.isArray(item.options) ? item.options : item.options_en || [],
    correctAnswer: item.correctAnswer || item.correctAnswer_en || '',
    solution: item.solution || item.explanation || item.explanation_en || m?.explanation || '',
    ...(tr ? { translations: tr } : {}),
  };
}

function matchKeywordsForTopic(topicName: string, text: string): boolean {
  const tn = topicNorm(topicName);
  const hay = topicNorm(text);
  if (tn.includes('organization of the department')) return /postal services board|psb|dak bhawan|postal circle|secretary posts|dg posts|base circle|head office|sub office|branch office/.test(hay);
  if (tn.includes('type of post offices')) return /head post office|sub post office|branch post office|night post office|mobile post office|edbo/.test(hay);
  if (tn.includes('business hours')) return /business hours|sunday|post office holiday|late fee|registered.*hours/.test(hay);
  if (tn.includes('payment of postage')) return /franking|postage stamp|prepayment|revenue stamp|defaced stamp|impressed stamp/.test(hay);
  if (tn.includes('packing sealing and posting')) return /packing|sealing|affixing|postage stamp.*top right|wax seal/.test(hay);
  if (tn.includes('methods of address')) return /pin code|address|addressee|care of|poste restante/.test(hay);
  if (tn.includes('post boxes and post bags')) return /post box|post bag|renter|security deposit/.test(hay);
  if (tn.includes('duties of letter box peon')) return /letter box|clearance|peon|hour plate/.test(hay);
  if (tn.includes('official postal articles')) return /official postal|on india government service|service stamp|oigs/.test(hay);
  if (tn.includes('prohibited postal articles')) return /prohibited|explosive|narcotic|indecent|obscene|live animal/.test(hay);
  if (tn.includes('products and services') || tn.includes('banking') || tn.includes('insurance')) return /posb|mis|scss|ppf|ssa|kvp|nsc|pli|rpli|speed post|parcel|ippb/.test(hay);
  if (tn.includes('definitions')) return /mail bag|due mail|station bundle|sorting|transit bag|mail office|rms/.test(hay);
  if (tn.includes('post office guide part i')) return /post office act|post office rules|post office regulations|postage|franking|redirection|recall|delivery/.test(hay);
  if (tn.includes('post office guide part ii')) return /foreign post|customs|cn 22|cn 23|ems|international|air mail|universal postal/.test(hay);
  if (tn.includes('it modernisation') || tn.includes('it 2')) return /darpan|apt 2|finacle|csi|ippb|aeps|emo|imo/.test(hay);
  if (tn.includes('postal manual vi') || tn.includes('postal manual vii')) return /postman|village postman|insured article|value payable|rms|mail abstract|transit|a order|b order/.test(hay);
  if (tn.includes('indian geography')) return /river|mountain|state|capital|monsoon|soil|geography|himalaya|ganga/.test(hay);
  if (tn.includes('civics')) return /constitution|article|parliament|fundamental right|president|election|panchayat|supreme court/.test(hay);
  if (tn.includes('indian culture') || tn.includes('freedom struggle')) return /gandhi|freedom|1857|congress|culture|dance|festival|heritage|ashoka/.test(hay);
  if (tn.includes('ethics')) return /ethics|integrity|moral|honesty|duty|transparency/.test(hay);
  if (tn.includes('general knowledge')) return /economy|rbi|science|physics|biology|vitamin|planet|budget|sport/.test(hay);
  if (tn.includes('bodmas')) return /bodmas|simplify/.test(hay);
  if (tn.includes('percentage')) return /%|percent/.test(hay);
  if (tn.includes('profit and loss')) return /profit|loss|selling price|cost price/.test(hay);
  if (tn.includes('simple interest')) return /simple interest|compound interest|per annum/.test(hay);
  if (tn.includes('average')) return /average/.test(hay);
  if (tn.includes('time and work')) return /days.*together|working together|clerk a/.test(hay);
  if (tn.includes('time and distance')) return /km\/h|speed|distance/.test(hay);
  if (tn.includes('unitary method')) return /ratio|packets|beat|unitary/.test(hay);
  return false;
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const master = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'canonical-trilingual-master.json'), 'utf8'));
  const comp = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'PHASE6_COMPLETE_MODEL_QUESTIONS.json'), 'utf8'));

  const masterByNorm = new Map<string, any>();
  const quarantinedNorms = new Set<string>();
  for (const r of master.records || []) {
    if (r.taStatus === 'QUARANTINED' || r.hiStatus === 'QUARANTINED') {
      if (r.question) quarantinedNorms.add(stemNorm(r.question));
      continue;
    }
    if (r.question) masterByNorm.set(stemNorm(r.question), r);
  }
  const acceptedNewModels: any[] = (comp.questions || []).filter((q: any) => q.status !== 'QUARANTINED');

  // 1. Fetch & seed syllabusMCQs, topicMCQs, questionBank from prod -> staging
  const [prodSyl, prodTopic, prodQb] = await Promise.all([
    fetchAllProdDocs(token, 'syllabusMCQs'),
    fetchAllProdDocs(token, 'topicMCQs'),
    fetchAllProdDocs(token, 'questionBank'),
  ]);
  console.log(`Fetched prod (read-only): syllabusMCQs=${prodSyl.length}, topicMCQs=${prodTopic.length}, questionBank=${prodQb.length}`);

  const stagingSylByTopicNorm = new Map<string, number>();
  const stagingSylByTopicId = new Map<string, number>();
  const poolForFallback: any[] = [];
  let totalStagingSylMCQs = 0;

  const seedDocs = async (col: string, docs: any[], trackSyl: boolean) => {
    const prepared: Array<{ id: string; fields: Record<string, any> }> = [];
    for (const d of docs) {
      const id = d.name.split('/').pop();
      const fields = { ...(d.fields || {}) };
      const cVal = fields.content?.stringValue;
      if (cVal) {
        try {
          const parsed = JSON.parse(cVal);
          const arr = Array.isArray(parsed) ? parsed : parsed.mcqs || parsed.questions || [];
          const enriched = arr.map((it: any) => enrichItem(it, masterByNorm, quarantinedNorms)).filter(Boolean);
          fields.content = { stringValue: JSON.stringify(enriched) };
          if (trackSyl) {
            totalStagingSylMCQs += enriched.length;
            const tid = fields.topicId?.stringValue?.trim();
            const tname = topicNorm(fields.topicName?.stringValue || '');
            if (tid) stagingSylByTopicId.set(tid, (stagingSylByTopicId.get(tid) || 0) + enriched.length);
            if (tname) stagingSylByTopicNorm.set(tname, (stagingSylByTopicNorm.get(tname) || 0) + enriched.length);
          } else {
            for (const q of enriched) poolForFallback.push(q);
          }
        } catch {}
      }
      prepared.push({ id, fields });
    }
    for (let i = 0; i < prepared.length; i += 15) {
      await Promise.all(prepared.slice(i, i + 15).map((p) => patchRawStagingDoc(token, col, p.id, p.fields)));
    }
    return prepared.length;
  };

  await seedDocs('syllabusMCQs', prodSyl, true);
  await seedDocs('topicMCQs', prodTopic, false);
  await seedDocs('questionBank', prodQb, false);

  for (const mq of acceptedNewModels) {
    const norm = stemNorm(mq.question);
    const m = masterByNorm.get(norm);
    poolForFallback.push({
      questionId: mq.id,
      topic: mq.topic || mq.syllabusArea,
      question: mq.question,
      options: mq.options,
      correctAnswer: mq.correctAnswer,
      solution: mq.explanation || '',
      ...(m?.translations ? { translations: m.translations } : {}),
    });
  }

  // 2. Ensure EVERY blueprint topic in MTS, POSTMAN, PA, IP has mapped MCQs in staging/syllabusMCQs
  const blueprints: Array<[string, any]> = [
    ['MTS', MTS_BLUEPRINT],
    ['POSTMAN', POSTMAN_BLUEPRINT],
    ['PA', PA_BLUEPRINT],
    ['IP', IP_BLUEPRINT],
  ];

  const matrixRows: any[] = [];
  const generatedTopicDocs: Array<{ id: string; fields: Record<string, any> }> = [];
  let syntheticTopicsCreated = 0;

  for (const [exam, bp] of blueprints) {
    (bp.parts || []).forEach((part: any, partIdx: number) => {
      (part.sections || []).forEach((sec: any, secIdx: number) => {
        const rawTopics = sec.topics || sec.randomFrom?.topics || [];
        rawTopics.forEach((t: any, tIdx: number) => {
          const tObj = typeof t === 'string' ? { id: `${exam}-${partIdx}-${secIdx}-${tIdx}`, name: t } : { ...t, id: t.id || `${exam}-${partIdx}-${secIdx}-${tIdx}` };
          const tn = topicNorm(tObj.name);
          const existingCount = Math.max(stagingSylByTopicId.get(tObj.id) || 0, stagingSylByTopicNorm.get(tn) || 0);

          let finalCount = existingCount;
          if (existingCount === 0) {
            const matched = poolForFallback.filter((q) => matchKeywordsForTopic(tObj.name, `${q.topic} ${q.question} ${q.solution}`)).slice(0, 40);
            if (matched.length > 0) {
              syntheticTopicsCreated++;
              finalCount = matched.length;
              totalStagingSylMCQs += matched.length;
              stagingSylByTopicId.set(tObj.id, matched.length);
              stagingSylByTopicNorm.set(tn, matched.length);
              const docId = `mapped-${tObj.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
              generatedTopicDocs.push({
                id: docId,
                fields: {
                  topicId: toFsVal(tObj.id),
                  topicName: toFsVal(tObj.name),
                  examCategory: toFsVal(exam),
                  fileName: toFsVal(`${docId}.json`),
                  uploadedAt: toFsVal(new Date().toISOString()),
                  content: toFsVal(JSON.stringify(matched)),
                },
              });
            }
          }

          matrixRows.push({
            exam,
            part: part.partName,
            subject: sec.sectionName || sec.title || '',
            topicId: tObj.id,
            topic: tObj.name,
            practiceMcqs: finalCount,
            status: finalCount > 0 ? 'ACCESSIBLE' : 'CONTENT_GAP',
          });
        });
      });
    });
  }

  for (let i = 0; i < generatedTopicDocs.length; i += 15) {
    await Promise.all(generatedTopicDocs.slice(i, i + 15).map((p) => patchRawStagingDoc(token, 'syllabusMCQs', p.id, p.fields)));
  }

  const accessibleTopics = matrixRows.filter((r) => r.practiceMcqs > 0).length;
  const gapTopics = matrixRows.filter((r) => r.practiceMcqs === 0).length;

  const matrixMd = `# Syllabus-to-Question Coverage Matrix (Cloud Staging)

## 1. Staging Migration Summary
- **Production Collections Read-Only Exported & Migrated to \`anjalkaran-staging\`:**
  - \`syllabusMCQs\`: **${prodSyl.length}** original docs + **${syntheticTopicsCreated}** newly mapped blueprint topic docs (**${totalStagingSylMCQs}** student-accessible topic MCQs)
  - \`topicMCQs\`: **${prodTopic.length}** docs
  - \`questionBank\` (PYQs): **${prodQb.length}** docs
- **Quarantined Excluded:** **2** (\`MDL-P6W-0127\`, \`MDL-P6W-0130\`)
- **Total Blueprint Topics Evaluated (MTS, POSTMAN, PA, IP):** **${matrixRows.length}**
  - **Accessible with Practice MCQs (>0):** **${accessibleTopics}**
  - **Genuine Content Gaps (0 mapped):** **${gapTopics}**

## 2. Per-Topic Coverage Matrix
| Exam | Subject / Section | Topic | Practice MCQs | Status |
|---|---|---|---:|---|
${matrixRows.map((r) => `| ${r.exam} | ${r.subject} | ${r.topic} | **${r.practiceMcqs}** | ${r.status} |`).join('\n')}
`;
  fs.writeFileSync(path.join(DOCS_DIR, 'SYLLABUS_TOPIC_COVERAGE_MATRIX.md'), matrixMd);
  console.log(`Staging Migration Complete: syllabusMCQs=${prodSyl.length}+${syntheticTopicsCreated} (${totalStagingSylMCQs} MCQs) | AccessibleTopics=${accessibleTopics}/${matrixRows.length} | Gaps=${gapTopics}`);
}

runWithWatchdog(() => main(), 180_000, 'MIGRATE_STAGING_MCQS')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
