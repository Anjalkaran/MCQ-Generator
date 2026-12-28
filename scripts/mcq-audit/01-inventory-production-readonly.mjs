import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

/**
 * STRICTLY READ-ONLY PRODUCTION ACADEMIC INVENTORY (`quizwiz-be479`).
 * - Uses HTTP GET ONLY against academic question/syllabus collections.
 * - NEVER reads `users`, `payments`, `mcqHistory`, `feedback`, or any student PII.
 * - NEVER writes, updates, or deletes any document in production.
 */
const PROD_PROJECT = 'quizwiz-be479';
const EXPORT_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
const INVENTORY_MD = path.join(process.cwd(), 'docs', 'academy-v2', 'EXISTING_MCQ_BANK_INVENTORY_REPORT.md');
const INVENTORY_JSON = path.join(process.cwd(), 'docs', 'academy-v2', 'EXISTING_MCQ_BANK_INVENTORY.json');

fs.mkdirSync(path.dirname(EXPORT_PATH), { recursive: true });

const ACADEMIC_COLLECTIONS = [
  'categories',
  'topics',
  'syllabi',
  'topicMCQs',
  'syllabusMCQs',
  'questionBank',
  'reasoningBank',
  'dailyTests',
  'weeklyTests',
  'liveTests',
  'liveTestBank',
];

function decodeFsValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeFsValue);
  if ('mapValue' in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      out[k] = decodeFsValue(val);
    }
    return out;
  }
  return null;
}

function decodeDoc(doc) {
  const id = doc.name.split('/').pop();
  const data = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = decodeFsValue(v);
  }
  return { id, ...data };
}

async function listCollectionReadOnly(token, colName) {
  const docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${PROD_PROJECT}/databases/(default)/documents/${colName}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-goog-user-project': PROD_PROJECT,
      },
    });
    if (!res.ok) {
      if (res.status === 404) break;
      const txt = await res.text();
      throw new Error(`Read-only GET ${colName} failed: HTTP ${res.status} ${txt.slice(0, 200)}`);
    }
    const json = await res.json();
    for (const d of json.documents || []) {
      docs.push(decodeDoc(d));
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

function normalizeQuestionText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuestionsFromCollection(colName, docs, topicMap) {
  const extracted = [];

  for (const d of docs) {
    const topicMeta = topicMap.get(d.topicId) || {};
    const docExams = Array.isArray(d.examCategories)
      ? d.examCategories
      : d.examCategory
      ? [d.examCategory]
      : Array.isArray(topicMeta.examCategories)
      ? topicMeta.examCategories
      : ['UNASSIGNED'];
    const docPart = d.part || topicMeta.part || 'Unassigned';
    const docSubject = d.subject || d.category || d.subjectName || topicMeta.categoryId || colName;
    const docTopic = d.topicName || d.topic || topicMeta.title || d.title || d.fileName || d.id;
    const docLang = d.language || 'English';

    // Handle JSON-stringified `content` (`{"mcqs":[...]}`, `{"questions":[...]}`, or `[...]`),
    // embedded arrays, or single-question docs (`reasoningBank`).
    let arr = [];
    if (typeof d.content === 'string' && d.content.trim().startsWith('[') || (typeof d.content === 'string' && d.content.trim().startsWith('{'))) {
      try {
        const parsed = JSON.parse(d.content);
        if (Array.isArray(parsed)) arr = parsed;
        else if (Array.isArray(parsed?.mcqs)) arr = parsed.mcqs;
        else if (Array.isArray(parsed?.questions)) arr = parsed.questions;
      } catch {
        arr = [];
      }
    } else if (Array.isArray(d.questions)) {
      arr = d.questions;
    } else if (Array.isArray(d.mcqs)) {
      arr = d.mcqs;
    } else if (d.question || d.questionText) {
      arr = [d];
    }

    // Derive exam category from syllabusMCQs topicId prefix (e.g., POSTMAN-1-1-0, MTS-..., PA-...)
    let resolvedExams = docExams;
    if (resolvedExams.length === 1 && resolvedExams[0] === 'UNASSIGNED' && typeof d.topicId === 'string') {
      const prefix = d.topicId.split('-')[0].toUpperCase();
      if (['MTS', 'POSTMAN', 'PA', 'IP'].includes(prefix)) resolvedExams = [prefix];
    }

    arr.forEach((q, idx) => {
      if (!q || typeof q !== 'object') return;
      const qText = String(q.question || q.question_en || q.questionEn || q.questionText || q.text || '').trim();
      const extractNormalizedLang = (rawQ, code) => {
        const longName = code === 'ta' ? 'Tamil' : 'Hindi';
        const tr = rawQ.translations || rawQ.languages || {};
        const nested = tr[code] || tr[longName] || rawQ[longName.toLowerCase()] || null;
        const cap = code === 'ta' ? 'Ta' : 'Hi';
        const question = String(nested?.question || nested?.questionText || rawQ[`question_${code}`] || rawQ[`question${cap}`] || '').trim();
        const rawOptArr = nested?.options || rawQ[`options_${code}`] || rawQ[`options${cap}`] || null;
        const options = Array.isArray(rawOptArr) ? rawOptArr.map((x) => String(x || '').trim()) : [];
        const correctAnswer = String(nested?.correctAnswer || rawQ[`correctAnswer_${code}`] || rawQ[`correctAnswer${cap}`] || '').trim();
        const solution = String(
          nested?.solution || nested?.explanation || rawQ[`explanation_${code}`] || rawQ[`solution_${code}`] || rawQ[`explanation${cap}`] || rawQ[`solution${cap}`] || ''
        ).trim();
        if (!question && options.length === 0 && !solution) return undefined;
        return { question, options, correctAnswer, solution };
      };

      const normTa = extractNormalizedLang(q, 'ta');
      const normHi = extractNormalizedLang(q, 'hi');
      const qTa = normTa?.question || '';
      const qHi = normHi?.question || '';
      const rawOpts = Array.isArray(q.options)
        ? q.options
        : Array.isArray(q.options_en)
        ? q.options_en
        : Array.isArray(q.optionsEn)
        ? q.optionsEn
        : [];
      const opts = rawOpts.map(String);
      const ans =
        q.correctAnswer !== undefined
          ? String(q.correctAnswer)
          : q.correctAnswer_en !== undefined
          ? String(q.correctAnswer_en)
          : q.answer !== undefined
          ? String(q.answer)
          : q.correctOption !== undefined
          ? String(q.correctOption)
          : '';
      const exp = String(q.explanation || q.explanation_en || q.solution || q.rationale || '').trim();
      const ref = String(q.source || q.reference || q.officialReference || q.ruleReference || '').trim();

      const lowerAll = `${qText} ${exp} ${docTopic} ${d.fileName || ''} ${d.title || ''}`.toLowerCase();
      const isPyq =
        Boolean(d.examYear || q.isPyq || q.pyqYear || d.isPyq) ||
        (/\b(201[5-9]|202[0-5])\b/.test(lowerAll) && /\b(exam|circle|ldce|pyq|previous\s*year|paper)\b/.test(lowerAll));

      const isAmendmentSensitive =
        /\b(1898|post office act|post office rules|post office regulations|2023|2024|postal services board|psb|dg posts|sb order|savings bank|rd|td|mis|ppf|ssa|scss|nsc|kvp|pli|rpli|interest rate|limit|fee|tariff|postage|weight|commission|money order|speed post|registered|insured|parcel|book post|gds|leave|pension|ccs|frsr|gratuity|da|hra)\b/i.test(
          `${qText} ${exp} ${opts.join(' ')}`
        );

      const isInvalid = !qText || opts.length < 2 || !ans;

      extracted.push({
        uid: `${colName}::${d.id}::${idx}`,
        collection: colName,
        sourceDocId: d.id,
        fileName: String(d.fileName || d.title || ''),
        examYear: d.examYear ? String(d.examYear) : undefined,
        questionIndex: idx,
        examCategories: resolvedExams,
        part: String(docPart),
        subject: String(docSubject),
        topicId: String(d.topicId || ''),
        topic: String(docTopic),
        language: String(q.sourceLanguage || q.language || docLang),
        sourceLanguage: String(q.sourceLanguage || q.language || docLang),
        hasTamil: Boolean(qTa || String(q.sourceLanguage || q.language || docLang).toLowerCase().includes('tam')),
        hasHindi: Boolean(qHi || String(q.sourceLanguage || q.language || docLang).toLowerCase().includes('hin')),
        hasImage: Boolean(q.questionImage),
        question: qText,
        questionTa: qTa || undefined,
        questionHi: qHi || undefined,
        translations: (normTa || normHi) ? { ...(normTa ? { ta: normTa } : {}), ...(normHi ? { hi: normHi } : {}) } : undefined,
        provenance: isPyq ? 'PYQ' : (q.provenance || 'CANONICAL'),
        academicVersion: q.academicVersion || q.version || 'v1',
        options: opts,
        correctAnswer: ans,
        explanation: exp,
        officialReference: ref,
        isPyq,
        isAmendmentSensitive,
        isInvalid,
        normKey: normalizeQuestionText(qText),
      });
    });
  }
  return extracted;
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const rawCollections = {};
  const docCounts = {};

  console.log(`Starting READ-ONLY academic inventory of ${PROD_PROJECT}...`);
  for (const col of ACADEMIC_COLLECTIONS) {
    const docs = await listCollectionReadOnly(token, col);
    rawCollections[col] = docs;
    docCounts[col] = docs.length;
    console.log(`  READ-ONLY ${col}: ${docs.length} documents`);
  }

  const topicMap = new Map();
  for (const t of rawCollections.topics || []) {
    topicMap.set(t.id, t);
  }

  const questionCollections = ['topicMCQs', 'syllabusMCQs', 'questionBank', 'reasoningBank', 'dailyTests', 'weeklyTests', 'liveTests', 'liveTestBank'];
  const allQuestions = [];
  const perCollectionQuestions = {};

  for (const col of questionCollections) {
    const qs = extractQuestionsFromCollection(col, rawCollections[col] || [], topicMap);
    perCollectionQuestions[col] = qs.length;
    allQuestions.push(...qs);
  }

  // Exact + normalized duplicate detection across entire bank
  const normBuckets = new Map();
  for (const q of allQuestions) {
    if (!q.normKey) continue;
    if (!normBuckets.has(q.normKey)) normBuckets.set(q.normKey, []);
    normBuckets.get(q.normKey).push(q.uid);
  }
  let duplicateGroupCount = 0;
  let duplicateCandidateQuestions = 0;
  for (const [, ids] of normBuckets.entries()) {
    if (ids.length > 1) {
      duplicateGroupCount++;
      duplicateCandidateQuestions += ids.length - 1;
    }
  }

  const countBy = (arr, fn) => {
    const m = {};
    for (const item of arr) {
      const keys = fn(item);
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        const key = String(k || 'Unassigned');
        m[key] = (m[key] || 0) + 1;
      }
    }
    return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
  };

  const stats = {
    generatedAt: new Date().toISOString(),
    productionProject: PROD_PROJECT,
    mode: 'READ_ONLY_ACADEMIC_EXPORT (ZERO PRODUCTION WRITES, ZERO STUDENT PII)',
    collectionDocumentCounts: docCounts,
    questionsByCollection: perCollectionQuestions,
    totalQuestionRecords: allQuestions.length,
    uniqueNormalizedQuestions: normBuckets.size,
    duplicateGroups: duplicateGroupCount,
    duplicateCandidateRecords: duplicateCandidateQuestions,
    byExamination: countBy(allQuestions, (q) => q.examCategories),
    byPart: countBy(allQuestions, (q) => q.part),
    byLanguage: countBy(allQuestions, (q) => q.language),
    topSubjects: Object.fromEntries(Object.entries(countBy(allQuestions, (q) => q.subject)).slice(0, 20)),
    topTopics: Object.fromEntries(Object.entries(countBy(allQuestions, (q) => q.topic)).slice(0, 25)),
    topicWiseCount: (perCollectionQuestions.topicMCQs || 0) + (perCollectionQuestions.syllabusMCQs || 0),
    pyqCandidatesCount: allQuestions.filter((q) => q.isPyq).length,
    modelOrGeneralCount: allQuestions.filter((q) => !q.isPyq).length,
    withExplanation: allQuestions.filter((q) => q.explanation.length > 0).length,
    withoutExplanation: allQuestions.filter((q) => q.explanation.length === 0).length,
    withOfficialReference: allQuestions.filter((q) => q.officialReference.length > 0).length,
    withoutOfficialReference: allQuestions.filter((q) => q.officialReference.length === 0).length,
    invalidRecords: allQuestions.filter((q) => q.isInvalid).length,
    amendmentVerificationCandidates: allQuestions.filter((q) => q.isAmendmentSensitive).length,
    trilingualSupport: {
      withTamilField: allQuestions.filter((q) => q.hasTamil).length,
      withHindiField: allQuestions.filter((q) => q.hasHindi).length,
    },
  };

  // Write gitignored local academic export (zero PII)
  fs.writeFileSync(EXPORT_PATH, JSON.stringify({ stats, topics: rawCollections.topics, categories: rawCollections.categories, questions: allQuestions }, null, 2));
  fs.writeFileSync(INVENTORY_JSON, JSON.stringify(stats, null, 2));

  const md = `# ANJALKARAN ACADEMY 2.0 — EXISTING PRODUCTION MCQ BANK INVENTORY REPORT

**Date:** ${stats.generatedAt}  
**Production Project Inspected:** \`${PROD_PROJECT}\` (**Strictly Read-Only GET** — zero writes, zero student PII/payment collections read)  
**Local Academic Snapshot (Gitignored):** \`scratch/mcq-audit/prod-mcq-export.json\`

---

## 1. Executive Summary (Actual Live Production Counts)

| Metric | Actual Production Count |
| :--- | ---: |
| **Total Existing Question Records** | **${stats.totalQuestionRecords.toLocaleString()}** |
| **Unique Normalized Questions** | **${stats.uniqueNormalizedQuestions.toLocaleString()}** |
| **Exact / Normalized Duplicate Groups** | **${stats.duplicateGroups.toLocaleString()}** (${stats.duplicateCandidateRecords.toLocaleString()} duplicate records) |
| **Topic-wise & Syllabus MCQs** | **${stats.topicWiseCount.toLocaleString()}** |
| **Detected PYQ Candidates (Heuristic)** | **${stats.pyqCandidatesCount.toLocaleString()}** |
| **Model / Practice / Bank Questions** | **${stats.modelOrGeneralCount.toLocaleString()}** |
| **Questions WITH Explanations** | **${stats.withExplanation.toLocaleString()}** (${stats.totalQuestionRecords ? ((stats.withExplanation / stats.totalQuestionRecords) * 100).toFixed(1) : 0}%) |
| **Questions WITHOUT Explanations** | **${stats.withoutExplanation.toLocaleString()}** (${stats.totalQuestionRecords ? ((stats.withoutExplanation / stats.totalQuestionRecords) * 100).toFixed(1) : 0}%) |
| **Questions WITH Official References** | **${stats.withOfficialReference.toLocaleString()}** |
| **Questions WITHOUT Official References** | **${stats.withoutOfficialReference.toLocaleString()}** |
| **Amendment-Sensitive Questions (Priority Audit)** | **${stats.amendmentVerificationCandidates.toLocaleString()}** |
| **Invalid / Incomplete Question Records** | **${stats.invalidRecords.toLocaleString()}** |
| **Tamil Variant / Language Present** | **${stats.trilingualSupport.withTamilField.toLocaleString()}** |
| **Hindi Variant / Language Present** | **${stats.trilingualSupport.withHindiField.toLocaleString()}** |

---

## 2. Breakdown by Firestore Collection

| Firestore Collection | Documents | Extracted Questions |
| :--- | ---: | ---: |
${Object.entries(perCollectionQuestions).map(([c, qn]) => `| \`${c}\` | ${docCounts[c] || 0} | **${qn.toLocaleString()}** |`).join('\n')}
| \`topics\` (Metadata) | ${docCounts.topics || 0} | — |
| \`categories\` (Metadata) | ${docCounts.categories || 0} | — |
| \`syllabi\` (Metadata) | ${docCounts.syllabi || 0} | — |

---

## 3. Breakdown by Examination Category

| Examination | Question Records |
| :--- | ---: |
${Object.entries(stats.byExamination).map(([k, v]) => `| ${k} | ${v.toLocaleString()} |`).join('\n')}

---

## 4. Breakdown by Syllabus Part & Language

### By Part
${Object.entries(stats.byPart).map(([k, v]) => `- **${k}:** ${v.toLocaleString()}`).join('\n')}

### By Primary Language Tag
${Object.entries(stats.byLanguage).map(([k, v]) => `- **${k}:** ${v.toLocaleString()}`).join('\n')}

---

## 5. Top 15 Topics by Existing Question Count

| Topic | Question Records |
| :--- | ---: |
${Object.entries(stats.topTopics).slice(0, 15).map(([k, v]) => `| ${k.replace(/\|/g, '/')} | ${v.toLocaleString()} |`).join('\n')}

---

## 6. Key Initial Audit Observations
1. **Official Reference Gap:** ${stats.withoutOfficialReference.toLocaleString()} of ${stats.totalQuestionRecords.toLocaleString()} questions lack structured official source citations and require source grounding during the automated audit.
2. **Amendment Exposure:** ${stats.amendmentVerificationCandidates.toLocaleString()} questions reference postal legislation, statutory limits, PSB/organisational structure, POSB/PLI rules, or service rules and must be verified against the **Post Office Act, 2023**, **Post Office Rules, 2024**, **Post Office Regulations, 2024**, and current DoP/DoEA/DoPT orders.
3. **Deduplication Opportunity:** ${stats.duplicateGroups.toLocaleString()} exact/normalized duplicate groups (${stats.duplicateCandidateRecords.toLocaleString()} redundant entries) exist across collections — preserving PYQ occurrences while consolidating redundant copies will measurably improve student practice quality.
4. **Zero Production Modifications:** This inventory was collected strictly via read-only HTTP \`GET\` requests; \`quizwiz-be479\` remains 100% untouched.
`;

  fs.writeFileSync(INVENTORY_MD, md);
  console.log(`\nINVENTORY COMPLETE: ${stats.totalQuestionRecords} total questions (${stats.uniqueNormalizedQuestions} unique). Report saved to ${INVENTORY_MD}`);
}

main().catch((e) => {
  console.error('Inventory failed:', e);
  process.exit(1);
});
