/**
 * ANJALKARAN ACADEMY 2.0 — 100-QUESTION TRILINGUAL TRANSLATION PILOT (EN → TA & HI)
 *
 * Uses permanent execution standard:
 *   - Bounded 30s AbortController requests (fetchWithAbort)
 *   - ModelCircuitBreaker + max 3 attempts with backoff + jitter
 *   - Strict $0.15 USD pilot expenditure ceiling (BudgetMonitor)
 *   - 10-question batches with independent checkpointing
 *   - Dual-pass: (1) Natural TA & HI translation preserving canonical ID & option index
 *                (2) Independent semantic, numerical, terminology & back-translation verification
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  fetchWithAbort,
  ModelCircuitBreaker,
  BudgetMonitor,
  runWithWatchdog,
} from '../../src/lib/mcq-audit/execution-standard';

const PILOT_CAP_USD = 0.15;
const REQUEST_TIMEOUT_MS = 35_000;
const JOB_MAX_RUNTIME_MS = 480_000; // 8 minutes hard cap
const MAX_RETRIES = 3;
const BATCH_SIZE = 10;

const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SELECTION_PATH = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_SELECTION.json');
const CP_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'trilingual-pilot-checkpoint.json');
const RESULTS_PATH = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_RESULTS.json');

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
};

const MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
const cb = new ModelCircuitBreaker(3, 90_000);
const budget = new BudgetMonitor(PILOT_CAP_USD);

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
}

function hasTamil(s: string): boolean {
  return /[\u0B80-\u0BFF]/.test(s || '');
}

function hasHindi(s: string): boolean {
  return /[\u0900-\u097F]/.test(s || '');
}

function extractNumbers(s: string): string[] {
  return (String(s || '').match(/\d+(?:\.\d+)?/g) || []).sort();
}

async function callGemini(apiKey: string, prompt: string) {
  let lastErr: Error = new Error('No available models');
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const avail = MODEL_CHAIN.filter((m) => cb.isAvailable(m));
    if (avail.length === 0) throw new Error('CIRCUIT_OPEN_ALL_MODELS');
    const model = avail[(attempt - 1) % avail.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetchWithAbort(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Connection: 'close' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
        },
        REQUEST_TIMEOUT_MS
      );
      if (!res.ok) {
        const bodyTxt = (await res.text()).slice(0, 200);
        if (res.status === 429 || res.status === 503 || res.status >= 500) {
          cb.recordFailure(model);
          lastErr = new Error(`HTTP ${res.status} (${model}): ${bodyTxt}`);
          if (attempt < MAX_RETRIES) {
            await new Promise((r) => setTimeout(r, 2000 * attempt + Math.floor(Math.random() * 500)));
            continue;
          }
          throw lastErr;
        }
        throw new Error(`HTTP ${res.status} (${model}): ${bodyTxt}`);
      }
      cb.recordSuccess(model);
      const data = (await res.json()) as any;
      const u = data.usageMetadata || {};
      const inTok = Number(u.promptTokenCount || 0);
      const outTok = Number(u.candidatesTokenCount || 0) + Number(u.thoughtsTokenCount || 0);
      const rate = PRICING[model] || PRICING['gemini-3.5-flash-lite'];
      const costUsd = (inTok / 1e6) * rate.inPerM + (outTok / 1e6) * rate.outPerM;
      const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || '{}')
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      return { parsed: JSON.parse(raw), inTok, outTok, costUsd, model };
    } catch (err: any) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (String(lastErr.message).includes('ABORT_TIMEOUT')) cb.recordFailure(model);
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 1500 * attempt + Math.floor(Math.random() * 400)));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

async function main() {
  const apiKey = loadGeminiKey();
  const sel = JSON.parse(fs.readFileSync(SELECTION_PATH, 'utf8'));
  const items: any[] = sel.items || [];

  const cp: {
    translationInTok: number;
    translationOutTok: number;
    translationSpendUsd: number;
    verificationInTok: number;
    verificationOutTok: number;
    verificationSpendUsd: number;
    completedIds: string[];
    results: any[];
    failed: any[];
  } = fs.existsSync(CP_PATH)
    ? JSON.parse(fs.readFileSync(CP_PATH, 'utf8'))
    : {
        translationInTok: 0,
        translationOutTok: 0,
        translationSpendUsd: 0,
        verificationInTok: 0,
        verificationOutTok: 0,
        verificationSpendUsd: 0,
        completedIds: [],
        results: [],
        failed: [],
      };

  const doneSet = new Set<string>(cp.completedIds);
  const remaining = items.filter((q) => !doneSet.has(String(q.id)));

  console.log(`Trilingual Pilot Starting | Total=${items.length} | AlreadyDone=${doneSet.size} | SpendSoFar=$${(cp.translationSpendUsd + cp.verificationSpendUsd).toFixed(5)} / $${PILOT_CAP_USD}`);

  for (let i = 0; i < remaining.length; i += BATCH_SIZE) {
    const totalSpend = cp.translationSpendUsd + cp.verificationSpendUsd;
    try {
      budget.assertWithinBudget(totalSpend, 0.005);
    } catch (e: any) {
      console.warn(e.message);
      break;
    }

    const batch = remaining.slice(i, i + BATCH_SIZE);
    const compactInput = batch.map((q) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      const ansIdx = opts.findIndex((o: any) => String(o).trim() === String(q.correctAnswer).trim());
      return {
        id: q.id,
        domain: q.pilotDomain,
        question: q.question,
        options: opts,
        correctIndex: ansIdx >= 0 ? ansIdx : 0,
        explanation: q.explanation || '',
      };
    });

    const transPrompt = [
      'Translate these India Post departmental exam MCQs from English into NATURAL, exam-appropriate Tamil (ta) and Hindi (hi).',
      'TAMIL STANDARD: Clear natural Tamil for departmental candidates; avoid archaic literary words; retain familiar English postal abbreviations (e.g. POSB, PLI, RPLI, GDS, TRCA, Speed Post, BODMAS) where helpful.',
      'HINDI STANDARD: Clear natural exam-appropriate Hindi; preserve official departmental terms & familiar English abbreviations.',
      'CRITICAL PARITY RULES: Preserve exact numbers, currency (₹), dates, rule/section numbers, and exact option order so correctIndex remains identical.',
      'Return strict JSON: {"translations":[{"id":string,"ta":{"question":string,"options":[string,string,string,string],"solution":string},"hi":{"question":string,"options":[string,string,string,string],"solution":string}}]}',
      JSON.stringify(compactInput),
    ].join('\n');

    try {
      const tRes = await callGemini(apiKey, transPrompt);
      cp.translationInTok += tRes.inTok;
      cp.translationOutTok += tRes.outTok;
      cp.translationSpendUsd = Number((cp.translationSpendUsd + tRes.costUsd).toFixed(6));

      const tArr: any[] = Array.isArray(tRes.parsed)
        ? tRes.parsed
        : Array.isArray(tRes.parsed?.translations)
        ? tRes.parsed.translations
        : (Object.values(tRes.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];
      const tMap = new Map(tArr.map((t, idx) => [String(t.id || batch[idx]?.id), t]));

      const verifyPayload = compactInput.map((src) => ({
        id: src.id,
        en: { question: src.question, options: src.options, correctIndex: src.correctIndex, explanation: src.explanation },
        ta: tMap.get(String(src.id))?.ta || null,
        hi: tMap.get(String(src.id))?.hi || null,
      }));

      const verPrompt = [
        'Independently verify Tamil (ta) and Hindi (hi) translations against English (en) for:',
        '1. Semantic equivalence & natural exam readability (reject awkward machine literalism)',
        '2. Exact numerical, date, rule-number, and correctIndex parity',
        '3. Official India Post terminology accuracy',
        '4. Provide brief English back-translation summary of the translated stem.',
        'Return strict JSON: {"verifications":[{"id":string,"taApproved":boolean,"hiApproved":boolean,"taBackTranslation":string,"hiBackTranslation":string,"notes":string}]}',
        JSON.stringify(verifyPayload),
      ].join('\n');

      const vRes = await callGemini(apiKey, verPrompt);
      cp.verificationInTok += vRes.inTok;
      cp.verificationOutTok += vRes.outTok;
      cp.verificationSpendUsd = Number((cp.verificationSpendUsd + vRes.costUsd).toFixed(6));

      const vArr: any[] = Array.isArray(vRes.parsed)
        ? vRes.parsed
        : Array.isArray(vRes.parsed?.verifications)
        ? vRes.parsed.verifications
        : (Object.values(vRes.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];
      const vMap = new Map(vArr.map((v, idx) => [String(v.id || batch[idx]?.id), v]));

      for (const q of batch) {
        const t = tMap.get(String(q.id));
        const v = vMap.get(String(q.id));
        const opts: string[] = Array.isArray(q.options) ? q.options : [];
        const ansIdx = Math.max(0, opts.findIndex((o) => String(o).trim() === String(q.correctAnswer).trim()));

        const taOk =
          Boolean(t?.ta?.question) &&
          hasTamil(t.ta.question) &&
          Array.isArray(t.ta.options) &&
          t.ta.options.length === 4 &&
          new Set(t.ta.options.map((x: any) => String(x).trim())).size === 4 &&
          Boolean(v?.taApproved);

        const hiOk =
          Boolean(t?.hi?.question) &&
          hasHindi(t.hi.question) &&
          Array.isArray(t.hi.options) &&
          t.hi.options.length === 4 &&
          new Set(t.hi.options.map((x: any) => String(x).trim())).size === 4 &&
          Boolean(v?.hiApproved);

        if (taOk && hiOk) {
          cp.completedIds.push(String(q.id));
          cp.results.push({
            id: q.id,
            pilotDomain: q.pilotDomain,
            syllabusArea: q.syllabusArea || q.topic || q.pilotDomain,
            provenance: q.provenance || (q.pilotDomain === 'Historical PYQs' ? 'PYQ' : 'MODEL_QUESTION'),
            difficulty: q.difficulty || 'MEDIUM',
            officialCitation: q.officialCitation || '',
            question: q.question,
            options: opts,
            correctAnswer: q.correctAnswer,
            correctIndex: ansIdx,
            explanation: q.explanation || '',
            translations: {
              ta: {
                question: t.ta.question,
                options: t.ta.options,
                correctAnswer: t.ta.options[ansIdx],
                solution: t.ta.solution,
              },
              hi: {
                question: t.hi.question,
                options: t.hi.options,
                correctAnswer: t.hi.options[ansIdx],
                solution: t.hi.solution,
              },
            },
            verification: {
              taApproved: true,
              hiApproved: true,
              taBackTranslation: v?.taBackTranslation || '',
              hiBackTranslation: v?.hiBackTranslation || '',
              enNumbers: extractNumbers(q.question + ' ' + q.correctAnswer),
              taNumbers: extractNumbers(t.ta.question + ' ' + t.ta.options[ansIdx]),
              hiNumbers: extractNumbers(t.hi.question + ' ' + t.hi.options[ansIdx]),
              notes: v?.notes || 'Verified',
              verifiedByModel: vRes.model,
            },
          });
        } else {
          cp.failed.push({ id: q.id, pilotDomain: q.pilotDomain, taOk, hiOk, notes: v?.notes || 'Validation failed' });
        }
      }

      fs.writeFileSync(CP_PATH, JSON.stringify(cp, null, 2));
      console.log(`  Batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(remaining.length / BATCH_SIZE)} | Verified=${cp.results.length}/${items.length} | Failed=${cp.failed.length} | Spend=$${(cp.translationSpendUsd + cp.verificationSpendUsd).toFixed(5)}`);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Batch halted (${msg.slice(0, 120)}). Preserving ${cp.results.length} completed translations.`);
      fs.writeFileSync(CP_PATH, JSON.stringify(cp, null, 2));
      if (msg.includes('CIRCUIT_OPEN_ALL_MODELS')) break;
    }
  }

  const totalPilotSpend = Number((cp.translationSpendUsd + cp.verificationSpendUsd).toFixed(6));
  const payload = {
    generatedAt: new Date().toISOString(),
    pilotTargetCount: items.length,
    completedCount: cp.results.length,
    failedCount: cp.failed.length,
    existingValidTranslationsReused: 0,
    newlyGeneratedTranslations: cp.results.length,
    expenditure: {
      translationInTok: cp.translationInTok,
      translationOutTok: cp.translationOutTok,
      translationSpendUsd: cp.translationSpendUsd,
      verificationInTok: cp.verificationInTok,
      verificationOutTok: cp.verificationOutTok,
      verificationSpendUsd: cp.verificationSpendUsd,
      totalPilotSpendUsd: totalPilotSpend,
      pilotCapUsd: PILOT_CAP_USD,
    },
    failedItems: cp.failed,
    items: cp.results,
  };
  fs.writeFileSync(RESULTS_PATH, JSON.stringify(payload, null, 2));
  console.log(`Pilot Finished: ${cp.results.length}/${items.length} verified | failed=${cp.failed.length} | totalSpend=$${totalPilotSpend}`);
}

runWithWatchdog(() => main(), JOB_MAX_RUNTIME_MS, 'TRILINGUAL_PILOT')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Pilot failed:', err);
    process.exit(1);
  });
