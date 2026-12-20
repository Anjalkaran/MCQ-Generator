/**
 * PHASE 5A — INDEPENDENT ACADEMIC VERIFICATION, EXCEPTION RESOLUTION & CORRECTION REVALIDATION
 *
 * Strictly within the $10.00 USD cumulative Phase 5 budget ceiling ($0.8568 prior spend).
 * Uses `gemini-3.5-flash` ($0.30/1M in, $2.50/1M out) for independent Tier-2 verification of:
 *   1. Stratified 500-question representative sample from the 10,954 Tier-1 bank (incl. VERIFIED_CURRENT!).
 *   2. All 78 unresolved academic exceptions (auto-resolving source-backed items, isolating genuine human queue).
 *   3. All 17 reported correction proposals (revalidating against official sources & preserving PYQs).
 *   4. All remaining missing explanations (reconciling 488 active canonical missing explanations).
 *
 * Resumable checkpoint saved continuously to `scratch/mcq-audit/phase5a-checkpoint.json`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';

const PRIOR_SPEND_USD = 0.856804;
const PHASE5A_CAP_USD = 6.00; // Leaves $4.00 below $10.00 cap for Phase 6 MCQ generation + safety margin
const MODEL = 'gemini-3.5-flash';
const IN_PER_M = 0.30;
const OUT_PER_M = 2.50;

const EXPORT_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
const P5_CP_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'phase5-full-audit-checkpoint.json');
const CORR_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'PHASE5_VERIFIED_CORRECTIONS.json');
const EXC_PATH = path.join(process.cwd(), 'docs', 'academy-v2', 'PHASE5_ACADEMIC_EXCEPTION_QUEUE.json');
const CP_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'phase5a-checkpoint.json');

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
}

interface RawQ {
  uid: string;
  collection: string;
  normKey?: string;
  topic?: string;
  examCategory?: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  isPyq?: boolean;
  isAmendmentSensitive?: boolean;
}

interface Phase5ACheckpoint {
  startedAt: string;
  updatedAt: string;
  priorSpendUsd: number;
  phase5aInTok: number;
  phase5aOutTok: number;
  phase5aSpendUsd: number;
  retries: number;
  sample500: Record<string, Record<string, unknown>>;
  exceptions78: Record<string, Record<string, unknown>>;
  corrections17: Record<string, Record<string, unknown>>;
  missingExpl: Record<string, Record<string, unknown>>;
}

function loadCp(): Phase5ACheckpoint {
  if (fs.existsSync(CP_PATH)) return JSON.parse(fs.readFileSync(CP_PATH, 'utf8'));
  return {
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    priorSpendUsd: PRIOR_SPEND_USD,
    phase5aInTok: 0,
    phase5aOutTok: 0,
    phase5aSpendUsd: 0,
    retries: 0,
    sample500: {},
    exceptions78: {},
    corrections17: {},
    missingExpl: {},
  };
}

function saveCp(cp: Phase5ACheckpoint) {
  cp.updatedAt = new Date().toISOString();
  fs.writeFileSync(CP_PATH, JSON.stringify(cp));
}

function cumSpend(cp: Phase5ACheckpoint): number {
  return cp.priorSpendUsd + cp.phase5aSpendUsd;
}

async function callFlash(apiKey: string, prompt: string, cp: Phase5ACheckpoint) {
  const models = ['gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
  for (let attempt = 1; attempt <= 6; attempt++) {
    const activeModel = models[(attempt - 1) % models.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        if ((res.status === 429 || res.status === 404 || res.status >= 500) && attempt < 6) {
          cp.retries++;
          await new Promise((r) => setTimeout(r, res.status === 429 ? 5000 : 1500));
          continue;
        }
        throw new Error(`HTTP ${res.status} (${activeModel}): ${txt.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
      };
      const u = data.usageMetadata || {};
      const inTok = Number(u.promptTokenCount || 0);
      const outTok = Number(u.candidatesTokenCount || 0) + Number(u.thoughtsTokenCount || 0);
      const costUsd = (inTok / 1e6) * IN_PER_M + (outTok / 1e6) * OUT_PER_M;
      const text = (data.candidates?.[0]?.content?.parts?.[0]?.text || '{}')
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      return { parsed: JSON.parse(text), inTok, outTok, costUsd };
    } catch (err) {
      if (attempt < 5) {
        cp.retries++;
        await new Promise((r) => setTimeout(r, 3000 * attempt));
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exhausted retries');
}

const SOURCES_CTX = OFFICIAL_ACADEMIC_SOURCES.map(
  (s) => `[${s.sourceId}] ${s.title} (${s.orderOrNotificationNo}, eff. ${s.effectiveDate}): ${s.amendedProvisionSummary}`
).join('\n');

function selectStratified500(canonical: RawQ[], p5Pass1: Record<string, Record<string, unknown>>) {
  const picked = new Map<string, { q: RawQ; stratum: string }>();
  const add = (list: RawQ[], stratum: string, limit: number) => {
    let c = 0;
    for (const q of list) {
      if (!picked.has(q.uid) && q.question && q.question.trim().length > 12) {
        picked.set(q.uid, { q, stratum });
        c++;
        if (c >= limit) break;
      }
    }
  };

  add(canonical.filter((q) => /post office act|postal manual|rule|regulation|section|ccs|gds/i.test(q.question)), 'STATUTORY_REGULATORY', 80);
  add(canonical.filter((q) => /posb|savings|sukanya|ssy|scss|ppf|nsc|kvp|mis|td|rd|deposit|interest/i.test(q.question)), 'POSB_LIMITS_ELIGIBILITY', 60);
  add(canonical.filter((q) => q.isAmendmentSensitive || /2023|2024|2025|amendment|effective|revised/i.test(q.question)), 'DATE_AMENDMENT_SENSITIVE', 60);
  add(canonical.filter((q) => q.isPyq), 'HISTORICAL_PYQ', 60);
  add(canonical.filter((q) => /1898|registered post|15 lakh|4 lakh/i.test((q.options || []).join(' ')) && !/1898|registered post|15 lakh|4 lakh/i.test(q.correctAnswer || '')), 'OBSOLETE_DISTRACTOR', 40);
  add(canonical.filter((q) => Boolean(p5Pass1[q.uid]?.officialCitation || p5Pass1[q.uid]?.officialSourceId)), 'NEWLY_CITED', 50);
  add(canonical.filter((q) => /\b\d+\s*(rs|₹|lakh|crore|kg|gm|grams|days|months|years|%)\b/i.test(q.question)), 'NUMERICAL_LIMITS', 50);

  // Deterministic pseudo-random lower-risk sample (100) to measure missed errors (false negatives)
  const remaining = canonical.filter((q) => !picked.has(q.uid));
  const step = Math.max(1, Math.floor(remaining.length / 100));
  for (let i = 0; i < remaining.length && picked.size < 500; i += step) {
    picked.set(remaining[i].uid, { q: remaining[i], stratum: 'RANDOM_LOW_RISK' });
  }
  return Array.from(picked.values()).slice(0, 500);
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T, idx: number) => Promise<void>) {
  let idx = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (true) {
        const i = idx++;
        if (i >= items.length) break;
        await worker(items[i], i);
      }
    })
  );
}

async function main() {
  const apiKey = loadGeminiKey();
  const raw = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8')) as { questions: RawQ[] };
  const p5 = JSON.parse(fs.readFileSync(P5_CP_PATH, 'utf8'));
  const corr17 = JSON.parse(fs.readFileSync(CORR_PATH, 'utf8')).items as Array<Record<string, unknown>>;
  const exc78 = JSON.parse(fs.readFileSync(EXC_PATH, 'utf8')).items as Array<Record<string, unknown>>;

  const active = raw.questions.filter((q) => q.collection !== 'reasoningBank');
  const canonMap = new Map<string, RawQ>();
  for (const q of active) {
    const k = q.normKey || q.uid;
    if (!canonMap.has(k)) canonMap.set(k, q);
  }
  const canonical = Array.from(canonMap.values());
  const byUid = new Map(canonical.map((q) => [q.uid, q]));
  const cp = loadCp();

  console.log(`Phase 5A Starting | Canonical=${canonical.length} | PriorSpend=$${cp.priorSpendUsd.toFixed(4)} | Phase5ASpend=$${cp.phase5aSpendUsd.toFixed(4)}`);

  // ==========================================================================
  // 1. STRATIFIED 500-QUESTION INDEPENDENT VERIFICATION (gemini-3.5-flash)
  // ==========================================================================
  const sample500 = selectStratified500(canonical, p5.pass1 || {});
  const pending500 = sample500.filter(({ q }) => !cp.sample500[q.uid]);
  const b500: Array<typeof pending500> = [];
  for (let i = 0; i < pending500.length; i += 20) b500.push(pending500.slice(i, i + 20));

  if (b500.length > 0) {
    console.log(`[1/4] Stratified 500Q Independent Verification: ${pending500.length} pending in ${b500.length} batches...`);
    let done = 0;
    await runPool(b500, 1, async (batch) => {
      if (cumSpend(cp) + 0.08 >= PHASE5A_CAP_USD) return;
      await new Promise((r) => setTimeout(r, 3500));
      const prompt = [
        'You are an INDEPENDENT SENIOR ACADEMIC AUDITOR for India Post departmental examinations.',
        'Independently audit each question below WITHOUT trusting any prior AI status. Check factual accuracy, current Indian postal rules, numerical limits, historical PYQ preservation, and whether any prior citation genuinely supports the answer.',
        'OFFICIAL SOURCE REGISTRY:',
        SOURCES_CTX,
        'Return strict JSON: {"results":[{"uid":string,"stratum":string,"independentStatus":"VERIFIED_CURRENT"|"VERIFIED_HISTORICAL"|"CORRECTION_REQUIRED"|"OUTDATED"|"AMBIGUOUS"|"HUMAN_REVIEW_REQUIRED","answerCorrect":boolean,"suggestedAnswer":string|null,"citationValid":boolean,"citationCategory":"OFFICIAL_CITATION_VERIFIED"|"MATHEMATICAL_DERIVATION"|"LOGICAL_DERIVATION"|"HISTORICAL_EXAM_SOURCE"|"OFFICIAL_CITATION_REQUIRED"|"SOURCE_UNAVAILABLE","explanationAdequate":boolean,"issue":string|null,"officialSourceId":string|null,"officialCitation":string|null}]}',
        'QUESTIONS:',
        JSON.stringify(
          batch.map(({ q, stratum }) => ({
            uid: q.uid,
            stratum,
            isPyq: Boolean(q.isPyq),
            question: q.question,
            options: q.options,
            correctAnswer: q.correctAnswer,
            explanation: (q.explanation || '').slice(0, 220),
            tier1Status: p5.pass1?.[q.uid]?.status || null,
            tier1Citation: p5.pass1?.[q.uid]?.officialCitation || null,
          }))
        ),
      ].join('\n');

      const { parsed, inTok, outTok, costUsd } = await callFlash(apiKey, prompt, cp);
      cp.phase5aInTok += inTok;
      cp.phase5aOutTok += outTok;
      cp.phase5aSpendUsd = Number((cp.phase5aSpendUsd + costUsd).toFixed(6));
      for (const r of parsed.results || []) {
        if (r.uid) cp.sample500[String(r.uid)] = { ...r, verifiedAt: new Date().toISOString() };
      }
      done++;
      if (done % 5 === 0 || done === b500.length) {
        saveCp(cp);
        console.log(`  [500Q] ${done}/${b500.length} batches | verified=${Object.keys(cp.sample500).length}/500 | cumSpend=$${cumSpend(cp).toFixed(4)}`);
      }
    });
    saveCp(cp);
  }

  // ==========================================================================
  // 2. RESOLVE ALL 78 ACADEMIC EXCEPTIONS (gemini-3.5-flash)
  // ==========================================================================
  const pendingExc = exc78.filter((e) => !cp.exceptions78[String(e.uid)]);
  const bExc: Array<typeof pendingExc> = [];
  for (let i = 0; i < pendingExc.length; i += 15) bExc.push(pendingExc.slice(i, i + 15));

  if (bExc.length > 0) {
    console.log(`[2/4] Resolving ${pendingExc.length} Academic Exceptions in ${bExc.length} batches...`);
    for (let bi = 0; bi < bExc.length; bi++) {
      if (cumSpend(cp) + 0.08 >= PHASE5A_CAP_USD) break;
      const batch = bExc[bi];
      const prompt = [
        'You are resolving previously flagged academic exceptions for India Post departmental examinations.',
        'Resolve each exception automatically ONLY if reliable official rules, mathematical proof, or established historical exam facts clearly determine the answer. Do NOT force an answer where evidence is genuinely missing or question text is broken—mark those as "GENUINELY_UNRESOLVED" with severity ("HIGH"|"MEDIUM"|"LOW").',
        'OFFICIAL SOURCE REGISTRY:',
        SOURCES_CTX,
        'Return strict JSON: {"resolutions":[{"uid":string,"resolution":"RESOLVED_VERIFIED_CURRENT"|"RESOLVED_CORRECTION_READY"|"RESOLVED_HISTORICAL_PYQ"|"GENUINELY_UNRESOLVED","severity":"HIGH"|"MEDIUM"|"LOW","verifiedAnswer":string|null,"officialCitation":string|null,"effectiveDate":string|null,"detailedExplanation":string,"unresolvedReason":string|null}]}',
        'EXCEPTIONS:',
        JSON.stringify(
          batch.map((e) => {
            const full = byUid.get(String(e.uid));
            return {
              uid: e.uid,
              priorStatus: e.status,
              priorIssue: e.issue,
              question: full?.question || e.question,
              options: full?.options || [],
              originalAnswer: full?.correctAnswer || e.originalAnswer,
              explanation: full?.explanation || '',
              isPyq: Boolean(full?.isPyq),
            };
          })
        ),
      ].join('\n');

      const { parsed, inTok, outTok, costUsd } = await callFlash(apiKey, prompt, cp);
      cp.phase5aInTok += inTok;
      cp.phase5aOutTok += outTok;
      cp.phase5aSpendUsd = Number((cp.phase5aSpendUsd + costUsd).toFixed(6));
      for (const r of parsed.resolutions || []) {
        if (r.uid) cp.exceptions78[String(r.uid)] = { ...r, resolvedAt: new Date().toISOString() };
      }
      saveCp(cp);
      console.log(`  [78 Exceptions] batch ${bi + 1}/${bExc.length} done | resolved=${Object.keys(cp.exceptions78).length}/${exc78.length} | cumSpend=$${cumSpend(cp).toFixed(4)}`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // ==========================================================================
  // 3. REVALIDATE ALL 17 REPORTED CORRECTION PROPOSALS (gemini-3.5-flash)
  // ==========================================================================
  const pendingCorr = corr17.filter((c) => !cp.corrections17[String(c.uid)]);
  if (pendingCorr.length > 0 && cumSpend(cp) + 0.08 < PHASE5A_CAP_USD) {
    console.log(`[3/4] Independently Revalidating all ${pendingCorr.length} Correction Proposals...`);
    const prompt = [
      'Independently revalidate these 17 proposed academic corrections for India Post departmental examinations.',
      'For each item, verify against official sources whether the proposed correction is genuinely required, accurate, and preserves historical PYQ wording where applicable.',
      'OFFICIAL SOURCE REGISTRY:',
      SOURCES_CTX,
      'Return strict JSON: {"revalidations":[{"uid":string,"verdict":"CONFIRMED_CORRECTION"|"FALSE_POSITIVE_KEEP_ORIGINAL"|"PRESERVE_PYQ_ADD_NOTE"|"HUMAN_REVIEW_REQUIRED","finalCorrectAnswer":string,"officialCitation":string|null,"effectiveDate":string|null,"reason":string,"detailedExplanation":string}]}',
      'PROPOSALS:',
      JSON.stringify(pendingCorr),
    ].join('\n');

    const { parsed, inTok, outTok, costUsd } = await callFlash(apiKey, prompt, cp);
    cp.phase5aInTok += inTok;
    cp.phase5aOutTok += outTok;
    cp.phase5aSpendUsd = Number((cp.phase5aSpendUsd + costUsd).toFixed(6));
    for (const r of parsed.revalidations || []) {
      if (r.uid) cp.corrections17[String(r.uid)] = { ...r, revalidatedAt: new Date().toISOString() };
    }
    saveCp(cp);
    console.log(`  [17 Corrections] revalidated=${Object.keys(cp.corrections17).length}/${corr17.length} | cumSpend=$${cumSpend(cp).toFixed(4)}`);
  }

  // ==========================================================================
  // 4. COMPLETE ALL REMAINING MISSING EXPLANATIONS (active canonical <20 chars without P5 improvedExplanation)
  // ==========================================================================
  const stillMissing = canonical.filter((q) => {
    const hasOrig = q.explanation && q.explanation.trim().length >= 20;
    const hasP5 = Boolean(p5.pass1?.[q.uid]?.improvedExplanation || p5.pass2?.[q.uid]?.improvedExplanation);
    return !hasOrig && !hasP5 && !cp.missingExpl[q.uid];
  });

  if (stillMissing.length > 0 && cumSpend(cp) + 0.08 < PHASE5A_CAP_USD) {
    console.log(`[4/4] Completing ${stillMissing.length} remaining missing explanations...`);
    for (let i = 0; i < stillMissing.length; i += 15) {
      const batch = stillMissing.slice(i, i + 15);
      const prompt = [
        'Write clear, concept-teaching explanations (including brief distractor rejection where helpful) for these India Post examination MCQs. If a question is broken/incomplete and cannot be reliably explained, mark resolvable=false.',
        'Return strict JSON: {"explanations":[{"uid":string,"resolvable":boolean,"explanation":string,"reasonIfUnresolvable":string|null}]}',
        'QUESTIONS:',
        JSON.stringify(batch.map((q) => ({ uid: q.uid, question: q.question, options: q.options, correctAnswer: q.correctAnswer }))),
      ].join('\n');
      const { parsed, inTok, outTok, costUsd } = await callFlash(apiKey, prompt, cp);
      cp.phase5aInTok += inTok;
      cp.phase5aOutTok += outTok;
      cp.phase5aSpendUsd = Number((cp.phase5aSpendUsd + costUsd).toFixed(6));
      for (const r of parsed.explanations || []) {
        if (r.uid) cp.missingExpl[String(r.uid)] = { ...r, completedAt: new Date().toISOString() };
      }
      saveCp(cp);
    }
    console.log(`  [Missing Explanations] processed=${Object.keys(cp.missingExpl).length} | cumSpend=$${cumSpend(cp).toFixed(4)}`);
  }

  console.log(`PHASE 5A VERIFICATION COMPLETE | 500Q=${Object.keys(cp.sample500).length} | Exc78=${Object.keys(cp.exceptions78).length} | Corr17=${Object.keys(cp.corrections17).length} | RemExpl=${Object.keys(cp.missingExpl).length} | CumSpend=$${cumSpend(cp).toFixed(4)} / $10.00`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
