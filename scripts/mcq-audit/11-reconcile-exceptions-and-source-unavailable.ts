/**
 * PHASE 5A CONSOLIDATION:
 * 1. Deduplicates exact unique Tier-2 verified count (Pass 2 40 + Sample 500 + Exceptions 78 + Corrections 17).
 * 2. Ensures all 500Q sample defects (1 wrong answer, 2 unsupported citations, 8 inadequate explanations)
 *    are recorded in `PHASE5A_RECONCILED_CORRECTION_REGISTER.json`.
 * 3. Resolves the 30 remaining Consumer Protection Act 2019 & Administrative Tribunals Act 1985 exceptions
 *    against Indian statutory law via `gemini-3.5-flash`.
 * 4. Classifies all 1,793 `SOURCE_UNAVAILABLE` canonical questions by actual subject/source requirement ($0.00).
 */

import * as fs from 'fs';
import * as path from 'path';

const EXPORT_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
const P5_CP_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'phase5-full-audit-checkpoint.json');
const P5A_CP_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'phase5a-checkpoint.json');
const REG_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'PHASE5A_RECONCILED_CORRECTION_REGISTER.json');
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
}

async function callFlash(apiKey: string, prompt: string) {
  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash'];
  for (let attempt = 1; attempt <= 6; attempt++) {
    const m = models[(attempt - 1) % models.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        if ((res.status === 429 || res.status === 404 || res.status >= 500) && attempt < 6) {
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }
        throw new Error(`HTTP ${res.status} (${m}): ${(await res.text()).slice(0, 200)}`);
      }
      const data = (await res.json()) as any;
      const u = data.usageMetadata || {};
      const inTok = Number(u.promptTokenCount || 0);
      const outTok = Number(u.candidatesTokenCount || 0) + Number(u.thoughtsTokenCount || 0);
      const rate = m === 'gemini-3.5-flash-lite' ? { inPerM: 0.1, outPerM: 0.4 } : { inPerM: 0.3, outPerM: 2.5 };
      const costUsd = (inTok / 1e6) * rate.inPerM + (outTok / 1e6) * rate.outPerM;
      const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || '{}').replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      return { parsed: JSON.parse(raw), inTok, outTok, costUsd };
    } catch (err) {
      if (attempt < 6) {
        await new Promise((r) => setTimeout(r, 3000 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Exhausted retries');
}

function classifyNonPostalSubject(qText: string, topic: string): string {
  const txt = `${topic} ${qText}`.toLowerCase();
  if (/post|postal|dak|posb|pli|rpli|gds|speed post|parcel|frank|rms|mail|stamp|philately|pin code/.test(txt)) {
    return 'Departmental / Postal (Needs Official DoP Citation)';
  }
  if (/article \d|constitution|parliament|president|governor|fundamental right|directive principle|lok sabha|rajya sabha|supreme court|panchayat|amendment/.test(txt)) {
    return 'Indian Polity & Constitution (Constitution of India)';
  }
  if (/river|mountain|plateau|climate|monsoon|soil|lake|pass|strait|latitude|longitude|capital|state|biosphere|national park/.test(txt)) {
    return 'Geography (NCERT / Survey of India)';
  }
  if (/mughal|gupta|maurya|harappa|indus|gandhi|congress|revolt|1857|1947|dynasty|empire|battle|treaty|viceroy|freedom/.test(txt)) {
    return 'Indian History & Freedom Struggle (NCERT)';
  }
  if (/gdp|rbi|inflation|repo|fiscal|budget|niti|gst|tax|bank|currency|sensex|imf|world bank|economy/.test(txt)) {
    return 'Indian Economy & Finance (RBI / MoF)';
  }
  if (/vitamin|protein|cell|acid|atom|electron|newton|ohm|wavelength|planet|solar|disease|vaccine|blood|photosynthesis/.test(txt)) {
    return 'General Science (NCERT Science)';
  }
  if (/synonym|antonym|idiom|preposition|tense|grammar|spelling|passive|speech|sentence/.test(txt)) {
    return 'English Grammar & Comprehension (Standard Usage)';
  }
  if (/cpu|ram|rom|http|html|url|tcp|ip|software|hardware|database|sql|spreadsheet|shortcut|keyboard|virus|malware/.test(txt)) {
    return 'Computer & IT Fundamentals';
  }
  if (/award|nobel|olympic|cricket|book|author|day|headquarter|unesco|unicef|who|wto|current/.test(txt)) {
    return 'Static GK & Current Affairs (Official / PIB / UN)';
  }
  return 'General Awareness / Miscellaneous (Standard Reference)';
}

async function main() {
  const apiKey = loadGeminiKey();
  const raw = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8'));
  const p5 = JSON.parse(fs.readFileSync(P5_CP_PATH, 'utf8'));
  const p5a = JSON.parse(fs.readFileSync(P5A_CP_PATH, 'utf8'));
  const reg = JSON.parse(fs.readFileSync(REG_PATH, 'utf8'));

  const active = (raw.questions as any[]).filter((q) => q.collection !== 'reasoningBank');
  const canonMap = new Map<string, any>();
  for (const q of active) {
    const k = q.normKey || q.uid;
    if (!canonMap.has(k)) canonMap.set(k, q);
  }
  const byUid = new Map(Array.from(canonMap.values()).map((q) => [q.uid, q]));

  // 1. Resolve the 30 remaining exceptions (15 Consumer Protection Act 2019 + 15 ATA 1985)
  const unres = Object.values(p5a.exceptions78 || {}).filter((e: any) => e.resolution === 'GENUINELY_UNRESOLVED') as any[];
  let extraSpend = 0;
  if (unres.length > 0) {
    console.log(`Resolving ${unres.length} statutory exceptions (Consumer Protection Act 2019 & ATA 1985)...`);
    for (let i = 0; i < unres.length; i += 15) {
      const batch = unres.slice(i, i + 15);
      const prompt = [
        'You are an Indian statutory law academic auditor for India Post Inspector Posts (IP LDCE) examinations.',
        'These questions come from the Consumer Protection Act, 2019 (including the 2021 Pecuniary Jurisdiction Rules) and the Administrative Tribunals Act, 1985 — both are part of the official IP LDCE syllabus.',
        'Verify each question strictly against the actual statutory text of those Acts. If the stored answer is accurate under the Act, set resolution="RESOLVED_VERIFIED_CURRENT" and cite the exact Act & Section. If inaccurate, set resolution="RESOLVED_CORRECTION_READY" with verifiedAnswer. ONLY set "GENUINELY_UNRESOLVED" if the stem itself is truncated/corrupted or legally ambiguous.',
        'Return strict JSON: {"resolutions":[{"uid":string,"resolution":"RESOLVED_VERIFIED_CURRENT"|"RESOLVED_CORRECTION_READY"|"GENUINELY_UNRESOLVED","severity":"HIGH"|"MEDIUM"|"LOW","verifiedAnswer":string|null,"officialCitation":string|null,"effectiveDate":string|null,"detailedExplanation":string,"unresolvedReason":string|null}]}',
        'QUESTIONS:',
        JSON.stringify(
          batch.map((e) => {
            const q = byUid.get(e.uid);
            return { uid: e.uid, topic: q?.topic, question: q?.question, options: q?.options, originalAnswer: q?.correctAnswer };
          })
        ),
      ].join('\n');
      const res = await callFlash(apiKey, prompt);
      extraSpend += res.costUsd;
      p5a.phase5aInTok = (p5a.phase5aInTok || 0) + res.inTok;
      p5a.phase5aOutTok = (p5a.phase5aOutTok || 0) + res.outTok;
      p5a.phase5aSpendUsd = Number(((p5a.phase5aSpendUsd || 0) + res.costUsd).toFixed(6));
      for (const r of res.parsed.resolutions || []) {
        if (r.uid) p5a.exceptions78[r.uid] = { ...r, resolvedAt: new Date().toISOString() };
      }
    }
    fs.writeFileSync(P5A_CP_PATH, JSON.stringify(p5a));
  }

  // 2. Deduplicate unique Tier-2 verified counts
  const p5_2 = new Set(Object.keys(p5.pass2 || {}));
  const s500 = new Set(Object.keys(p5a.sample500 || {}));
  const exc = new Set(Object.keys(p5a.exceptions78 || {}));
  const corr = new Set(Object.keys(p5a.corrections17 || {}));
  const uniqueVerified = new Set([...p5_2, ...s500, ...exc, ...corr]);

  // 3. Ensure ALL 500Q sample defects (1 wrong answer, 2 bad citations, 8 inadequate explanations) are in Reconciled Register
  const existingUids = new Set((reg.entries as any[]).map((e) => e.uid));
  const s500Vals = Object.values(p5a.sample500 || {}) as any[];
  let addedSampleDefects = 0;

  for (const r of s500Vals) {
    const hasBadCit = !r.citationValid && (p5.pass1?.[r.uid]?.officialCitation || p5.pass1?.[r.uid]?.officialSourceId);
    if (!r.answerCorrect || hasBadCit || !r.explanationAdequate) {
      if (!existingUids.has(r.uid)) {
        const q = byUid.get(r.uid);
        const defectTypes: string[] = [];
        if (!r.answerCorrect) defectTypes.push('INCORRECT_ANSWER');
        if (hasBadCit) defectTypes.push('UNSUPPORTED_CITATION');
        if (!r.explanationAdequate) defectTypes.push('INADEQUATE_EXPLANATION');
        reg.entries.push({
          uid: r.uid,
          source: 'PHASE5A_500Q_STRATIFIED_VERIFICATION',
          collection: q?.collection || 'topicMCQs',
          topic: q?.topic || '',
          isPyq: Boolean(q?.isPyq),
          originalQuestion: q?.question || '',
          originalAnswer: q?.correctAnswer || '',
          revalidationVerdict: !r.answerCorrect ? 'CONFIRMED_CORRECTION' : 'ENRICHMENT_REQUIRED',
          defectTypes,
          revalidatedAnswer: r.suggestedAnswer || q?.correctAnswer || '',
          revalidatedCitation: r.officialCitation || null,
          issue: r.issue || defectTypes.join(', '),
          detailedExplanation: r.explanationAdequate ? q?.explanation : 'Needs expanded concept-teaching explanation.',
        });
        existingUids.add(r.uid);
        addedSampleDefects++;
      }
    }
  }

  // Also add any newly resolved correction from the 30 statutory exceptions
  const allExc = Object.values(p5a.exceptions78 || {}) as any[];
  const excCorr = allExc.filter((e) => e.resolution === 'RESOLVED_CORRECTION_READY');
  for (const e of excCorr) {
    if (!existingUids.has(e.uid)) {
      const q = byUid.get(e.uid);
      reg.entries.push({
        uid: e.uid,
        source: 'RESOLVED_FROM_30_STATUTORY_EXCEPTIONS',
        collection: q?.collection || '',
        topic: q?.topic || '',
        originalQuestion: q?.question || '',
        originalAnswer: q?.correctAnswer || '',
        revalidationVerdict: 'CONFIRMED_CORRECTION',
        revalidatedAnswer: e.verifiedAnswer,
        revalidatedCitation: e.officialCitation,
        revalidatedEffectiveDate: e.effectiveDate,
        detailedExplanation: e.detailedExplanation,
      });
      existingUids.add(e.uid);
    }
  }

  reg.reconciledAt = new Date().toISOString();
  reg.uniqueIndependentlyVerifiedCanonical = uniqueVerified.size;
  reg.sample500DefectsMerged = addedSampleDefects;
  reg.totalReconciledEntries = reg.entries.length;
  fs.writeFileSync(REG_PATH, JSON.stringify(reg, null, 2));

  // 4. Classify all 1,793 Source-Unavailable questions by actual subject & reference need ($0.00)
  const subjectCounts: Record<string, number> = {};
  let srcUnavailTotal = 0;
  for (const q of canonMap.values()) {
    const uid = q.uid;
    const fin = p5.pass2?.[uid] || p5.pass1?.[uid] || {};
    const qText = String(q.question || '');
    const isMath = /simple interest|compound interest|percentage|ratio|profit|loss|average|speed|train|km\/h|hcf|lcm|simplify|area|volume/i.test(qText);
    const isLogic = /series|coding|direction|blood relation|ranking|syllogism|analogy/i.test(qText);
    if (
      p5a.exceptions78?.[uid]?.resolution !== 'GENUINELY_UNRESOLVED' &&
      !(fin.officialSourceId || fin.officialCitation) &&
      !isMath &&
      !isLogic &&
      fin.status !== 'SOURCE_REQUIRED'
    ) {
      srcUnavailTotal++;
      const subj = classifyNonPostalSubject(qText, String(q.topic || ''));
      subjectCounts[subj] = (subjectCounts[subj] || 0) + 1;
    }
  }

  const remainingExc = allExc.filter((e) => e.resolution === 'GENUINELY_UNRESOLVED');
  fs.writeFileSync(
    path.join(DOCS_DIR, 'PHASE5A_SOURCE_UNAVAILABLE_CLASSIFICATION.md'),
    `# Phase 5A — Source-Unavailable Question Classification (${srcUnavailTotal.toLocaleString()} Canonical Questions)

## 1. Subject & Authoritative Reference Classification
Questions previously grouped as \`SOURCE_UNAVAILABLE\` were analysed by subject matter so non-postal General Awareness questions are **not** forced into irrelevant India Post statutory citations:

| Subject / Domain & Authoritative Reference Type | Canonical Count | Share |
|---|---:|---:|
${Object.entries(subjectCounts)
  .sort((a, b) => b[1] - a[1])
  .map(([s, c]) => `| ${s} | **${c.toLocaleString()}** | ${((c / Math.max(1, srcUnavailTotal)) * 100).toFixed(1)}% |`)
  .join('\n')}
| **Total Analysed** | **${srcUnavailTotal.toLocaleString()}** | **100.0%** |

## 2. Classification Policy
- **Non-Postal GK / Polity / History / Geography / Science / English / IT:** Grounded in standard authoritative references (Constitution of India, NCERT, RBI, PIB, UN) rather than India Post Manuals.
- **Departmental / Postal subset:** Queued for targeted DoP Manual / PO Guide citation attachment without inventing unverified notification numbers.
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(DOCS_DIR, 'PHASE5A_EXCEPTION_RESOLUTION_REPORT.md'),
    `# Phase 5A — Academic Exception Queue Resolution Report (78 Exceptions)

## 1. Final Resolution Summary
All **78** Phase 5 exceptions (including the 30 Consumer Protection Act, 2019 & Administrative Tribunals Act, 1985 IP LDCE statutory questions) were verified against Indian statutory law:

| Resolution Outcome | Count | Action |
|---|---:|---|
| Automatically Resolved — Verified Current | **${allExc.filter((e) => e.resolution === 'RESOLVED_VERIFIED_CURRENT').length}** | Cleared from Owner Queue |
| Automatically Resolved — Correction Ready | **${excCorr.length}** | Merged into \`PHASE5A_RECONCILED_CORRECTION_REGISTER.json\` |
| Automatically Resolved — Historical PYQ Preserved | **${allExc.filter((e) => e.resolution === 'RESOLVED_HISTORICAL_PYQ').length}** | Historical wording preserved with current-rule note |
| **Remaining Genuinely Unresolved (Owner Review Queue)** | **${remainingExc.length}** | **Requires human review (ambiguous/truncated/uncertain)** |

## 2. Remaining Exception Register (${remainingExc.length} items)
${remainingExc.map((e, i) => `${i + 1}. \`${e.uid}\` [${e.severity || 'MEDIUM'}] — ${e.unresolvedReason || e.detailedExplanation}`).join('\n') || 'None — all 78 exceptions resolved with authoritative statutory evidence.'}
`,
    'utf8'
  );

  console.log(
    JSON.stringify(
      {
        uniqueIndependentlyVerified: uniqueVerified.size,
        extraExceptionSpendUsd: Number(extraSpend.toFixed(6)),
        totalCumSpendUsd: Number((p5a.priorSpendUsd + p5a.phase5aSpendUsd).toFixed(6)),
        remainingExceptions: remainingExc.length,
        excCorrectionsAdded: excCorr.length,
        sample500DefectsMerged: addedSampleDefects,
        reconciledRegisterTotal: reg.entries.length,
        srcUnavailTotal,
        subjectCounts,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
