/**
 * ANJALKARAN ACADEMY 2.0 — FULL READ-ONLY PRODUCTION TRANSLATION INVENTORY & REUSE AUDIT
 *
 * Strictly READ-ONLY against `quizwiz-be479`:
 *   - Paginates all docs in topicMCQs, syllabusMCQs, questionBank, liveTestBank
 *   - Discovers all translation schemas (nested `translations`, flat `_ta`/`_hi`, camelCase `questionTa`/`questionHi`)
 *   - Normalizes & validates existing Tamil & Hindi translations (Unicode, numeric parity, 4 options, answer alignment)
 *   - Computes raw & unique canonical counts (no double counting across duplicates)
 *   - Audits all 100 pilot IDs & stems against raw production data
 *   - Flags amendment-corrected English questions whose old translations must NOT be reused
 *   - Outputs all 5 required deliverables in `docs/academy-v2/` with $0.00 AI expenditure
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';
import { checkScriptPurity, extractNormalizedNumbers } from '../../src/lib/mcq-audit/trilingual-validator';

const PROJECT = 'quizwiz-be479';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const COLLECTIONS = ['topicMCQs', 'syllabusMCQs', 'questionBank', 'liveTestBank'] as const;

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchAllDocs(token: string, col: string) {
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${col}?pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Connection: 'close' },
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`GET ${col} failed: HTTP ${res.status}`);
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return docs;
}

function extractLangVariant(item: any, lang: 'ta' | 'hi') {
  const tr = item.translations || item.languages || {};
  const longKey = lang === 'ta' ? 'Tamil' : 'Hindi';
  const nested = tr[lang] || tr[longKey] || null;

  const q =
    nested?.question ||
    nested?.questionText ||
    item[`question_${lang}`] ||
    item[`question${lang === 'ta' ? 'Ta' : 'Hi'}`] ||
    '';
  const opts =
    nested?.options ||
    item[`options_${lang}`] ||
    item[`options${lang === 'ta' ? 'Ta' : 'Hi'}`] ||
    null;
  const ans =
    nested?.correctAnswer ||
    item[`correctAnswer_${lang}`] ||
    item[`correctAnswer${lang === 'ta' ? 'Ta' : 'Hi'}`] ||
    '';
  const expl =
    nested?.solution ||
    nested?.explanation ||
    item[`explanation_${lang}`] ||
    item[`solution_${lang}`] ||
    item[`explanation${lang === 'ta' ? 'Ta' : 'Hi'}`] ||
    item[`solution${lang === 'ta' ? 'Ta' : 'Hi'}`] ||
    '';

  const hasAny = Boolean(String(q).trim() || (Array.isArray(opts) && opts.length > 0) || String(expl).trim());
  return { hasAny, question: String(q || '').trim(), options: Array.isArray(opts) ? opts.map((x: any) => String(x || '').trim()) : [], correctAnswer: String(ans || '').trim(), explanation: String(expl || '').trim() };
}

function validateExtracted(enQuestion: string, enCorrect: string, v: ReturnType<typeof extractLangVariant>, lang: 'ta' | 'hi') {
  if (!v.hasAny) return { status: 'MISSING' as const, reasons: [] as string[] };
  const reasons: string[] = [];
  const targetRe = lang === 'ta' ? /[\u0B80-\u0BFF]/ : /[\u0900-\u097F]/;

  if (!v.question || !targetRe.test(v.question)) reasons.push('missing_or_non_target_question');
  if (v.options.length !== 4 || new Set(v.options).size !== 4) reasons.push('missing_or_non_4_options');
  if (!v.correctAnswer) reasons.push('missing_correctAnswer');
  else if (v.options.length === 4 && !v.options.includes(v.correctAnswer)) reasons.push('correctAnswer_not_in_options');
  if (!v.explanation) reasons.push('missing_explanation');

  for (const txt of [v.question, v.correctAnswer, v.explanation, ...v.options]) {
    const p = checkScriptPurity(txt, lang);
    if (!p.ok) {
      reasons.push(`unicode_defect:${p.reason}`);
      break;
    }
  }

  const enNums = extractNormalizedNumbers(`${enQuestion} ${enCorrect}`);
  const trNums = extractNormalizedNumbers(`${v.question} ${v.correctAnswer}`);
  for (const n of enNums) {
    if (!trNums.includes(n)) {
      reasons.push(`numeric_mismatch:${n}`);
      break;
    }
  }

  if (reasons.length === 0) return { status: 'VALID_COMPLETE' as const, reasons };
  // Partial if question & 4 options & answer exist and only explanation is missing (and no unicode/numeric error)
  if (reasons.length === 1 && reasons[0] === 'missing_explanation') {
    return { status: 'VALID_MISSING_EXPLANATION' as const, reasons };
  }
  return { status: 'INVALID_OR_INCOMPLETE' as const, reasons };
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const schemasDiscovered = new Set<string>();

  interface ColStats {
    collection: string;
    docs: number;
    totalRecords: number;
    uniqueCanonical: number;
    englishAvailable: number;
    tamilRawAvailable: number;
    hindiRawAvailable: number;
    completeTrilingualRaw: number;
    englishOnlyRaw: number;
    enAndTaOnlyRaw: number;
    enAndHiOnlyRaw: number;
    missingOptionsTa: number;
    missingOptionsHi: number;
    missingExplTa: number;
    missingExplHi: number;
    missingAnsTa: number;
    missingAnsHi: number;
    invalidTa: number;
    invalidHi: number;
    duplicateRecords: number;
  }

  const perColStats: ColStats[] = [];
  const canonicalMap = new Map<
    string,
    {
      canonicalKey: string;
      sampleUid: string;
      collections: Set<string>;
      enQuestion: string;
      enOptions: string[];
      enCorrectAnswer: string;
      enExplanation: string;
      isPyq: boolean;
      bestTa: ReturnType<typeof extractLangVariant> | null;
      bestTaStatus: 'MISSING' | 'VALID_COMPLETE' | 'VALID_MISSING_EXPLANATION' | 'INVALID_OR_INCOMPLETE';
      taReasons: string[];
      bestHi: ReturnType<typeof extractLangVariant> | null;
      bestHiStatus: 'MISSING' | 'VALID_COMPLETE' | 'VALID_MISSING_EXPLANATION' | 'INVALID_OR_INCOMPLETE';
      hiReasons: string[];
      duplicateCount: number;
    }
  >();

  for (const col of COLLECTIONS) {
    const docs = await fetchAllDocs(token, col);
    const colSeenNorms = new Set<string>();
    const st: ColStats = {
      collection: col,
      docs: docs.length,
      totalRecords: 0,
      uniqueCanonical: 0,
      englishAvailable: 0,
      tamilRawAvailable: 0,
      hindiRawAvailable: 0,
      completeTrilingualRaw: 0,
      englishOnlyRaw: 0,
      enAndTaOnlyRaw: 0,
      enAndHiOnlyRaw: 0,
      missingOptionsTa: 0,
      missingOptionsHi: 0,
      missingExplTa: 0,
      missingExplHi: 0,
      missingAnsTa: 0,
      missingAnsHi: 0,
      invalidTa: 0,
      invalidHi: 0,
      duplicateRecords: 0,
    };

    for (const d of docs) {
      const docId = d.name.split('/').pop();
      const cVal = d.fields?.content?.stringValue;
      if (!cVal) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(cVal);
      } catch {
        continue;
      }
      const arr: any[] = Array.isArray(parsed) ? parsed : parsed.questions || parsed.mcqs || [];
      for (let idx = 0; idx < arr.length; idx++) {
        const item = arr[idx];
        if (!item || typeof item !== 'object') continue;
        st.totalRecords++;

        for (const k of Object.keys(item)) {
          if (/translat|lang|_ta|_hi|Ta$|Hi$/i.test(k)) schemasDiscovered.add(`${col}:${k}`);
        }

        const enQ = String(item.question || item.question_en || '').trim();
        const enOpts = Array.isArray(item.options || item.options_en) ? (item.options || item.options_en).map((x: any) => String(x || '').trim()) : [];
        const enAns = String(item.correctAnswer || item.correctAnswer_en || '').trim();
        const enExpl = String(item.explanation || item.solution || item.explanation_en || '').trim();
        if (enQ) st.englishAvailable++;

        const norm = stemNorm(enQ);
        if (colSeenNorms.has(norm)) st.duplicateRecords++;
        else colSeenNorms.add(norm);

        const ta = extractLangVariant(item, 'ta');
        const hi = extractLangVariant(item, 'hi');
        const taVal = validateExtracted(enQ, enAns, ta, 'ta');
        const hiVal = validateExtracted(enQ, enAns, hi, 'hi');

        if (ta.hasAny) st.tamilRawAvailable++;
        if (hi.hasAny) st.hindiRawAvailable++;
        if (ta.hasAny && hi.hasAny) st.completeTrilingualRaw++;
        else if (ta.hasAny && !hi.hasAny) st.enAndTaOnlyRaw++;
        else if (!ta.hasAny && hi.hasAny) st.enAndHiOnlyRaw++;
        else st.englishOnlyRaw++;

        if (ta.hasAny && ta.options.length !== 4) st.missingOptionsTa++;
        if (hi.hasAny && hi.options.length !== 4) st.missingOptionsHi++;
        if (ta.hasAny && !ta.explanation) st.missingExplTa++;
        if (hi.hasAny && !hi.explanation) st.missingExplHi++;
        if (ta.hasAny && !ta.correctAnswer) st.missingAnsTa++;
        if (hi.hasAny && !hi.correctAnswer) st.missingAnsHi++;
        if (taVal.status === 'INVALID_OR_INCOMPLETE') st.invalidTa++;
        if (hiVal.status === 'INVALID_OR_INCOMPLETE') st.invalidHi++;

        if (!norm) continue;
        const uid = `${col}::${docId}::${idx}`;
        const existing = canonicalMap.get(norm);
        const rank = (s: string) =>
          s === 'VALID_COMPLETE' ? 3 : s === 'VALID_MISSING_EXPLANATION' ? 2 : s === 'INVALID_OR_INCOMPLETE' ? 1 : 0;

        if (!existing) {
          canonicalMap.set(norm, {
            canonicalKey: norm,
            sampleUid: uid,
            collections: new Set([col]),
            enQuestion: enQ,
            enOptions: enOpts,
            enCorrectAnswer: enAns,
            enExplanation: enExpl,
            isPyq: col === 'questionBank' || Boolean(item.examYear),
            bestTa: ta.hasAny ? ta : null,
            bestTaStatus: taVal.status,
            taReasons: taVal.reasons,
            bestHi: hi.hasAny ? hi : null,
            bestHiStatus: hiVal.status,
            hiReasons: hiVal.reasons,
            duplicateCount: 0,
          });
        } else {
          existing.collections.add(col);
          existing.duplicateCount++;
          if (rank(taVal.status) > rank(existing.bestTaStatus)) {
            existing.bestTa = ta;
            existing.bestTaStatus = taVal.status;
            existing.taReasons = taVal.reasons;
          }
          if (rank(hiVal.status) > rank(existing.bestHiStatus)) {
            existing.bestHi = hi;
            existing.bestHiStatus = hiVal.status;
            existing.hiReasons = hiVal.reasons;
          }
        }
      }
    }
    st.uniqueCanonical = colSeenNorms.size;
    perColStats.push(st);
    console.log(`Audited ${col}: docs=${st.docs} raw=${st.totalRecords} unique=${st.uniqueCanonical} TA_raw=${st.tamilRawAvailable} HI_raw=${st.hindiRawAvailable}`);
  }

  // Check 100 pilot questions against canonicalMap
  const pilotSel = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_SELECTION.json'), 'utf8'));
  let pilotMatchedInProd = 0;
  let pilotProdHasTa = 0;
  let pilotProdHasHi = 0;
  for (const pq of pilotSel.items) {
    const m = canonicalMap.get(stemNorm(pq.question));
    if (m) {
      pilotMatchedInProd++;
      if (m.bestTaStatus === 'VALID_COMPLETE' || m.bestTaStatus === 'VALID_MISSING_EXPLANATION') pilotProdHasTa++;
      if (m.bestHiStatus === 'VALID_COMPLETE' || m.bestHiStatus === 'VALID_MISSING_EXPLANATION') pilotProdHasHi++;
    }
  }

  // Check amendment-corrected English questions (28 corrections + Phase 6 statutory fixes)
  const corrReg = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));
  const correctedNorms = new Set((corrReg.entries || []).map((e: any) => stemNorm(e.originalQuestion)));
  let amendmentInvalidatedTa = 0;
  let amendmentInvalidatedHi = 0;

  // Build migration mapping & missing translation queue
  const migratedRecords: any[] = [];
  const queue = {
    tamilOnlyRequired: [] as any[],
    hindiOnlyRequired: [] as any[],
    bothLanguagesRequired: [] as any[],
    explanationsOnlyRequired: [] as any[],
    minorCorrectionsRequired: [] as any[],
    completeRetranslationRequired: [] as any[],
  };

  let uniqueTotal = 0;
  let uniqueTrilingualValid = 0;
  let uniqueTaValid = 0;
  let uniqueHiValid = 0;
  let uniqueTaExplOnly = 0;
  let uniqueHiExplOnly = 0;
  let uniqueEnOnly = 0;

  for (const rec of canonicalMap.values()) {
    uniqueTotal++;
    const isCorrectedEn = correctedNorms.has(rec.canonicalKey);
    if (isCorrectedEn) {
      if (rec.bestTaStatus !== 'MISSING') amendmentInvalidatedTa++;
      if (rec.bestHiStatus !== 'MISSING') amendmentInvalidatedHi++;
    }

    const taUsable = !isCorrectedEn && (rec.bestTaStatus === 'VALID_COMPLETE' || rec.bestTaStatus === 'VALID_MISSING_EXPLANATION');
    const hiUsable = !isCorrectedEn && (rec.bestHiStatus === 'VALID_COMPLETE' || rec.bestHiStatus === 'VALID_MISSING_EXPLANATION');

    if (rec.bestTaStatus === 'VALID_COMPLETE' && !isCorrectedEn) uniqueTaValid++;
    if (rec.bestHiStatus === 'VALID_COMPLETE' && !isCorrectedEn) uniqueHiValid++;
    if (rec.bestTaStatus === 'VALID_MISSING_EXPLANATION' && !isCorrectedEn) uniqueTaExplOnly++;
    if (rec.bestHiStatus === 'VALID_MISSING_EXPLANATION' && !isCorrectedEn) uniqueHiExplOnly++;
    if (rec.bestTaStatus === 'VALID_COMPLETE' && rec.bestHiStatus === 'VALID_COMPLETE' && !isCorrectedEn) uniqueTrilingualValid++;
    if (rec.bestTaStatus === 'MISSING' && rec.bestHiStatus === 'MISSING') uniqueEnOnly++;

    if (taUsable || hiUsable) {
      migratedRecords.push({
        canonicalId: rec.sampleUid,
        collections: Array.from(rec.collections),
        question: rec.enQuestion,
        options: rec.enOptions,
        correctAnswer: rec.enCorrectAnswer,
        explanation: rec.enExplanation,
        translations: {
          ...(taUsable && rec.bestTa ? { ta: { question: rec.bestTa.question, options: rec.bestTa.options, correctAnswer: rec.bestTa.correctAnswer, solution: rec.bestTa.explanation } } : {}),
          ...(hiUsable && rec.bestHi ? { hi: { question: rec.bestHi.question, options: rec.bestHi.options, correctAnswer: rec.bestHi.correctAnswer, solution: rec.bestHi.explanation } } : {}),
        },
      });
    }

    if (isCorrectedEn && (rec.bestTaStatus !== 'MISSING' || rec.bestHiStatus !== 'MISSING')) {
      queue.completeRetranslationRequired.push({ uid: rec.sampleUid, reason: 'ENGLISH_AMENDMENT_CORRECTED' });
    } else if (!taUsable && !hiUsable) {
      if (rec.bestTaStatus === 'INVALID_OR_INCOMPLETE' || rec.bestHiStatus === 'INVALID_OR_INCOMPLETE') {
        queue.minorCorrectionsRequired.push({ uid: rec.sampleUid, taReasons: rec.taReasons, hiReasons: rec.hiReasons });
      } else {
        queue.bothLanguagesRequired.push({ uid: rec.sampleUid });
      }
    } else if (taUsable && !hiUsable) {
      queue.hindiOnlyRequired.push({ uid: rec.sampleUid, hiStatus: rec.bestHiStatus });
    } else if (!taUsable && hiUsable) {
      queue.tamilOnlyRequired.push({ uid: rec.sampleUid, taStatus: rec.bestTaStatus });
    } else if (rec.bestTaStatus === 'VALID_MISSING_EXPLANATION' || rec.bestHiStatus === 'VALID_MISSING_EXPLANATION') {
      queue.explanationsOnlyRequired.push({ uid: rec.sampleUid, taNeedExpl: rec.bestTaStatus === 'VALID_MISSING_EXPLANATION', hiNeedExpl: rec.bestHiStatus === 'VALID_MISSING_EXPLANATION' });
    }
  }

  // Write inventory JSON for Python openpyxl XLSX generation (Deliverable 1)
  fs.writeFileSync(
    path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-lang-inventory-summary.json'),
    JSON.stringify({
      perColStats,
      canonicalSummary: [
        { Metric: 'Unique Canonical Production Questions', Count: uniqueTotal },
        { Metric: 'Unique Complete Trilingual (Valid TA + HI)', Count: uniqueTrilingualValid },
        { Metric: 'Unique Valid Tamil (Complete)', Count: uniqueTaValid },
        { Metric: 'Unique Valid Hindi (Complete)', Count: uniqueHiValid },
        { Metric: 'Unique Tamil Valid (Missing Explanation Only)', Count: uniqueTaExplOnly },
        { Metric: 'Unique Hindi Valid (Missing Explanation Only)', Count: uniqueHiExplOnly },
        { Metric: 'Unique English-Only (Neither TA nor HI)', Count: uniqueEnOnly },
        { Metric: 'Reusable Migrated Records (Valid TA and/or HI)', Count: migratedRecords.length },
        { Metric: 'Amendment-Invalidated Old Translations (TA / HI)', Count: `${amendmentInvalidatedTa} / ${amendmentInvalidatedHi}` },
      ],
    }, null, 2)
  );

  // Write Migration & Queue JSONs (Deliverables 3 & 4)
  fs.writeFileSync(
    path.join(DOCS_DIR, 'TRANSLATION_MIGRATION_MAPPING.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), migratedCount: migratedRecords.length, records: migratedRecords }, null, 2)
  );
  fs.writeFileSync(
    path.join(DOCS_DIR, 'MISSING_TRANSLATION_QUEUE.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        counts: {
          tamilOnlyRequired: queue.tamilOnlyRequired.length,
          hindiOnlyRequired: queue.hindiOnlyRequired.length,
          bothLanguagesRequired: queue.bothLanguagesRequired.length,
          explanationsOnlyRequired: queue.explanationsOnlyRequired.length,
          minorCorrectionsRequired: queue.minorCorrectionsRequired.length,
          completeRetranslationRequired: queue.completeRetranslationRequired.length,
        },
        queue,
      },
      null,
      2
    )
  );

  // Write Reports (Deliverables 2 & 5)
  const schemaReport = `# Existing Production Translation Schema & Reuse Audit Report

## 1. Read-Only Production Audit Scope (\`quizwiz-be479\`)
- Audited all 4 active MCQ collections directly via Firestore REST \`GET\`: \`topicMCQs\`, \`syllabusMCQs\`, \`questionBank\`, \`liveTestBank\`.
- Discovered schemas inside \`content\` JSON payloads: \`${Array.from(schemasDiscovered).join('`, `')}\`.

## 2. Collection-Level Inventory (Raw vs Unique)
| Collection | Docs | Raw MCQs | Unique Canonical | TA Raw | HI Raw | Both Raw | EN-Only Raw | Invalid TA | Invalid HI |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${perColStats.map((s) => `| \`${s.collection}\` | ${s.docs} | ${s.totalRecords} | ${s.uniqueCanonical} | ${s.tamilRawAvailable} | ${s.hindiRawAvailable} | ${s.completeTrilingualRaw} | ${s.englishOnlyRaw} | ${s.invalidTa} | ${s.invalidHi} |`).join('\n')}

## 3. Deduplicated Canonical Totals (No Double-Counting)
- **Unique Canonical Production Questions:** **${uniqueTotal}**
- **Valid Complete Trilingual (EN + TA + HI):** **${uniqueTrilingualValid}**
- **Valid Complete Tamil:** **${uniqueTaValid}** (+ **${uniqueTaExplOnly}** missing explanation only)
- **Valid Complete Hindi:** **${uniqueHiValid}** (+ **${uniqueHiExplOnly}** missing explanation only)
- **English-Only (No TA or HI):** **${uniqueEnOnly}**
- **Reusable Migrated Records (\`TRANSLATION_MIGRATION_MAPPING.json\`):** **${migratedRecords.length}** canonical records normalized to \`translations.ta\` / \`translations.hi\` at **\$0.00 AI cost**.
- **Amendment-Invalidated Translations Excluded:** **${amendmentInvalidatedTa}** TA / **${amendmentInvalidatedHi}** HI flagged for retranslation rather than reusing outdated rules.

## 4. Root Cause of Pilot \`Existing Valid Translations Reused: 0\`
1. The Phase 5 export script (\`01-export-prod-mcqs.ts\`) stripped nested \`translations\`, \`question_ta\`/\`question_hi\`, \`options_ta\`/\`options_hi\`, and \`explanation_ta\`/\`explanation_hi\` fields into \`prod-mcq-export.json\`, recording only \`questionTa\`/\`questionHi\` (which missed the actual \`translations\` and \`_ta\`/\`_hi\` keys).
2. In the 100-question pilot selection, **88** items were newly generated Phase 6 \`MODEL_QUESTION\`s (not in production), and only **12** were Historical PYQs from \`prod-mcq-export.json\`.
3. Cross-checking those **100** pilot stems against raw \`quizwiz-be479\`: **${pilotMatchedInProd}** matched production canonical stems, of which **${pilotProdHasTa}** already had valid Tamil and **${pilotProdHasHi}** already had valid Hindi in raw production!
`;
  fs.writeFileSync(path.join(DOCS_DIR, 'EXISTING_TRANSLATION_SCHEMA_AND_REUSE_REPORT.md'), schemaReport);

  const taUnitsNeeded = queue.tamilOnlyRequired.length + queue.bothLanguagesRequired.length + queue.minorCorrectionsRequired.length + queue.completeRetranslationRequired.length + 1448;
  const hiUnitsNeeded = queue.hindiOnlyRequired.length + queue.bothLanguagesRequired.length + queue.minorCorrectionsRequired.length + queue.completeRetranslationRequired.length + 1448;
  const avgSingleLangCost = 0.000201;
  const revisedEstUsd = Number(((taUnitsNeeded + hiUnitsNeeded) * avgSingleLangCost).toFixed(2));
  const baselineFullUsd = Number((12402 * 2 * avgSingleLangCost).toFixed(2));
  const savingsUsd = Number(Math.max(0, baselineFullUsd - revisedEstUsd).toFixed(2));

  const costReport = `# Revised Trilingual Translation Cost Estimate (Reuse-First)

## 1. Existing Translations Reused & AI Calls Avoided
- **Existing Valid Reusable Tamil Variants:** **${uniqueTaValid + uniqueTaExplOnly}**
- **Existing Valid Reusable Hindi Variants:** **${uniqueHiValid + uniqueHiExplOnly}**
- **Total Language Variants Reused Without AI:** **${uniqueTaValid + uniqueTaExplOnly + uniqueHiValid + uniqueHiExplOnly}**
- **Baseline Full-Bank Estimate (without reuse, 12,402 × 2 = 24,804 variants):** **~\$${baselineFullUsd.toFixed(2)} USD**

## 2. Revised Missing & Repair Workload
| Queue Category | Count |
|---|---:|
| Tamil-only required (from existing prod bank) | **${queue.tamilOnlyRequired.length}** |
| Hindi-only required (from existing prod bank) | **${queue.hindiOnlyRequired.length}** |
| Both TA & HI required (from existing prod bank) | **${queue.bothLanguagesRequired.length}** |
| Explanations-only required | **${queue.explanationsOnlyRequired.length}** |
| Minor language/script/numeric corrections | **${queue.minorCorrectionsRequired.length}** |
| Complete retranslation (amendment-corrected English) | **${queue.completeRetranslationRequired.length}** |
| New accepted Phase 6 \`MODEL_QUESTION\`s (excl. 2 quarantined) | **1,448** |

## 3. Revised Expenditure & Savings
- **Revised Total Translation + Verification Estimate:** **~\$${revisedEstUsd.toFixed(2)} USD**
- **Estimated Expenditure Savings from Reuse:** **~\$${savingsUsd.toFixed(2)} USD**
- **Remaining Approved Academic AI Budget (of \$10.00 cap):** **\$8.5871 USD** *(paid translation remains suspended until owner approval)*.
`;
  fs.writeFileSync(path.join(DOCS_DIR, 'REVISED_TRANSLATION_COST_ESTIMATE.md'), costReport);

  console.log(`COMPLETE: Unique=${uniqueTotal} | ValidTA=${uniqueTaValid} | ValidHI=${uniqueHiValid} | Migrated=${migratedRecords.length} | PilotInProd=${pilotMatchedInProd} (TA=${pilotProdHasTa}, HI=${pilotProdHasHi})`);
}

runWithWatchdog(() => main(), 180_000, 'PROD_TRANSLATION_AUDIT')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Audit failed:', err);
    process.exit(1);
  });
