/**
 * PHASE 6 — CONTROLLED REUSE-FIRST MISSING-LANGUAGE COMPLETION (§11 & §12)
 *
 * - Processes `controlled-completion-queue.json` in priority order (1..8)
 * - `EXPLANATION_REQUIRED`: translates ONLY missing explanation (preserves valid Q & options)
 * - `TRANSLATION_REQUIRED` / `MINOR_CORRECTION` / `AMENDMENT_UPDATE_REQUIRED`: full repair/translation
 * - Enforces $3.00 stage ceiling (BudgetMonitor) + 35s AbortController + ModelCircuitBreaker + 8m watchdog
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  fetchWithAbort,
  ModelCircuitBreaker,
  BudgetMonitor,
  runWithWatchdog,
} from '../../src/lib/mcq-audit/execution-standard';
import { formatGlossaryPromptBlock } from '../../src/lib/mcq-audit/terminology-glossary';
import { validateTranslatedVariant, checkScriptPurity } from '../../src/lib/mcq-audit/trilingual-validator';

const STAGE_CAP_USD = 3.00;
const REQUEST_TIMEOUT_MS = 35_000;
const JOB_MAX_RUNTIME_MS = 720_000; // 12 minutes per bounded run
const MAX_RETRIES = 3;
const BATCH_SIZE = 12;

const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');
const QUEUE_PATH = path.join(SCRATCH_DIR, 'controlled-completion-queue.json');
const CP_PATH = path.join(SCRATCH_DIR, 'controlled-completion-checkpoint.json');

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
};

const MODEL_CHAIN = ['gemini-3.5-flash-lite'];
const cb = new ModelCircuitBreaker(3, 90_000);
const budget = new BudgetMonitor(STAGE_CAP_USD);

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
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
            generationConfig: { responseMimeType: 'application/json', temperature: 0.15 },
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
            await new Promise((r) => setTimeout(r, 2000 * attempt + Math.floor(Math.random() * 400)));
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
        .replace(/[\u0000-\u0019]+/g, ' ')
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
  const qData = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  const allTasks: any[] = qData.tasks || [];

  const cp: {
    spendUsd: number;
    inTok: number;
    outTok: number;
    completedExplOnly: number;
    completedFullOrRepair: number;
    failedCount: number;
    doneKeys: string[];
    results: Record<string, any>;
    retryQueue: any[];
  } = fs.existsSync(CP_PATH)
    ? JSON.parse(fs.readFileSync(CP_PATH, 'utf8'))
    : {
        spendUsd: 0,
        inTok: 0,
        outTok: 0,
        completedExplOnly: 0,
        completedFullOrRepair: 0,
        failedCount: 0,
        doneKeys: [],
        results: {},
        retryQueue: [],
      };

  const doneSet = new Set<string>(cp.doneKeys);
  const pending = allTasks.filter((t) => !doneSet.has(`${t.id}::${t.lang}`));
  const maxBatchesArg = process.argv.find((a) => a.startsWith('--max-batches='));
  const maxBatches = maxBatchesArg ? Number(maxBatchesArg.split('=')[1]) : 1000; // bounded by watchdog + $3 cap

  console.log(`Controlled Completion | Pending=${pending.length} | Done=${doneSet.size} | StageSpend=$${cp.spendUsd.toFixed(5)}/$${STAGE_CAP_USD}`);

  const glossaryBlock = formatGlossaryPromptBlock();
  let batchesRun = 0;

  // Group into balanced interleaved Tamil & Hindi batches by priority
  const explTa = pending.filter((t) => t.taskType === 'EXPLANATION_REQUIRED' && t.lang === 'ta').map((t) => ({ ...t, mode: 'EXPL' }));
  const explHi = pending.filter((t) => t.taskType === 'EXPLANATION_REQUIRED' && t.lang === 'hi').map((t) => ({ ...t, mode: 'EXPL' }));
  const fullTa = pending.filter((t) => t.taskType !== 'EXPLANATION_REQUIRED' && t.lang === 'ta').map((t) => ({ ...t, mode: 'FULL' }));
  const fullHi = pending.filter((t) => t.taskType !== 'EXPLANATION_REQUIRED' && t.lang === 'hi').map((t) => ({ ...t, mode: 'FULL' }));
  const orderedGroups: any[] = [];
  const pushInterleaved = (a: any[], b: any[]) => {
    let ia = 0, ib = 0;
    while (ia < a.length || ib < b.length) {
      for (let k = 0; k < BATCH_SIZE && ia < a.length; k++) orderedGroups.push(a[ia++]);
      for (let k = 0; k < BATCH_SIZE && ib < b.length; k++) orderedGroups.push(b[ib++]);
    }
  };
  pushInterleaved(fullTa, fullHi);
  pushInterleaved(explTa, explHi);

  // Process in chunks of same (mode, lang) with bounded concurrency = 3
  const jobStart = Date.now();
  const SOFT_STOP_MS = 300_000; // clean exit at 5m so we don't block launch readiness
  const CONCURRENCY = 3;
  let idx = 0;

  while (idx < orderedGroups.length && batchesRun < maxBatches) {
    if (Date.now() - jobStart >= SOFT_STOP_MS) {
      console.log(`Soft runtime stop reached (${Math.round((Date.now() - jobStart) / 1000)}s). Exiting cleanly with checkpoint preserved.`);
      break;
    }
    try {
      budget.assertWithinBudget(cp.spendUsd, 0.05);
    } catch (e: any) {
      console.warn(e.message);
      break;
    }

    const waveBatches: any[][] = [];
    for (let w = 0; w < CONCURRENCY && idx < orderedGroups.length && batchesRun < maxBatches; w++) {
      const first = orderedGroups[idx];
      const batch: any[] = [];
      while (idx < orderedGroups.length && batch.length < BATCH_SIZE && orderedGroups[idx].mode === first.mode && orderedGroups[idx].lang === first.lang) {
        batch.push(orderedGroups[idx]);
        idx++;
      }
      if (batch.length > 0) {
        batchesRun++;
        waveBatches.push(batch);
      }
    }

    const waveResults = await Promise.allSettled(
      waveBatches.map(async (batch) => {
        const first = batch[0];
        const langName = first.lang === 'ta' ? 'Tamil' : 'Hindi';
        const prompt =
          first.mode === 'EXPL'
            ? [
                `Translate ONLY the English explanation into pure, natural ${langName} (${first.lang}) for these India Post exam MCQs.`,
                `STRICT SCRIPT RULE: Use ONLY ${langName} script + approved English abbreviations + numbers/symbols. NEVER mix Bengali/Telugu/Kannada.`,
                'GLOSSARY:\n' + glossaryBlock,
                'Return strict JSON: {"items":[{"key":string,"solution":string}]}',
                JSON.stringify(batch.map((t) => ({ key: `${t.id}::${t.lang}`, question: t.question, correctAnswer: t.correctAnswer, explanation: t.explanation }))),
              ].join('\n')
            : [
                `Translate/repair these India Post exam MCQs into pure, natural ${langName} (${first.lang}).`,
                `STRICT SCRIPT RULE: Use ONLY ${langName} script + approved English abbreviations + numbers/symbols. NEVER mix Bengali/Telugu/Kannada.`,
                'GLOSSARY:\n' + glossaryBlock,
                'Preserve exact numbers, ₹ amounts, dates, Section/Rule numbers, and exact option order.',
                'Return strict JSON: {"items":[{"key":string,"question":string,"options":[string,string,string,string],"solution":string}]}',
                JSON.stringify(batch.map((t) => ({ key: `${t.id}::${t.lang}`, question: t.question, options: t.options, explanation: t.explanation }))),
              ].join('\n');
        const res = await callGemini(apiKey, prompt);
        return { batch, first, res };
      })
    );

    let allCircuitsOpen = false;
    for (let w = 0; w < waveResults.length; w++) {
      const outcome = waveResults[w];
      const batch = waveBatches[w];
      if (outcome.status === 'rejected') {
        const msg = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
        console.warn(`Batch halted (${msg.slice(0, 90)}).`);
        if (msg.includes('CIRCUIT_OPEN_ALL_MODELS')) allCircuitsOpen = true;
        continue;
      }
      const { first, res } = outcome.value;
      cp.inTok += res.inTok;
      cp.outTok += res.outTok;
      cp.spendUsd = Number((cp.spendUsd + res.costUsd).toFixed(6));

      const arr: any[] = Array.isArray(res.parsed)
        ? res.parsed
        : Array.isArray(res.parsed?.items)
        ? res.parsed.items
        : (Object.values(res.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];
      const map = new Map(arr.map((x, k) => [String(x.key || `${batch[k]?.id}::${batch[k]?.lang}`), x]));

      for (const t of batch) {
        const key = `${t.id}::${t.lang}`;
        const out = map.get(key);
        if (!out) {
          cp.failedCount++;
          cp.retryQueue.push({ key, reason: 'missing_output' });
          continue;
        }
        if (first.mode === 'EXPL') {
          const sol = String(out.solution || '').trim();
          const p = checkScriptPurity(sol, first.lang);
          if (sol.length >= 15 && p.ok) {
            cp.doneKeys.push(key);
            cp.results[key] = { ...t.existingVariant, solution: sol };
            cp.completedExplOnly++;
          } else {
            cp.failedCount++;
            cp.retryQueue.push({ key, reason: p.reason || 'short_explanation' });
          }
        } else {
          const opts = Array.isArray(t.options) ? t.options : [];
          const ansIdx = Math.max(0, opts.findIndex((o: any) => String(o).trim() === String(t.correctAnswer).trim()));
          const enObj = { question: t.question, options: opts, correctIndex: ansIdx, solution: t.explanation || '' };
          const val = validateTranslatedVariant(enObj, out, first.lang);
          if (val.valid) {
            cp.doneKeys.push(key);
            cp.results[key] = { question: out.question, options: out.options, correctAnswer: out.options[ansIdx], solution: out.solution };
            cp.completedFullOrRepair++;
          } else {
            cp.failedCount++;
            cp.retryQueue.push({ key, reason: val.errors.join('; ') });
          }
        }
      }
    }
    fs.writeFileSync(CP_PATH, JSON.stringify(cp, null, 2));
    console.log(`  Wave @Batch ${batchesRun} | ExplDone=${cp.completedExplOnly} FullDone=${cp.completedFullOrRepair} | Spend=$${cp.spendUsd.toFixed(5)}`);
    if (allCircuitsOpen) break;
  }
  console.log(`Controlled Completion Run Finished | ExplDone=${cp.completedExplOnly} | FullDone=${cp.completedFullOrRepair} | Failed=${cp.failedCount} | StageSpend=$${cp.spendUsd.toFixed(5)}`);
}

runWithWatchdog(() => main(), JOB_MAX_RUNTIME_MS, 'CONTROLLED_COMPLETION')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Controlled completion failed:', err);
    process.exit(1);
  });
