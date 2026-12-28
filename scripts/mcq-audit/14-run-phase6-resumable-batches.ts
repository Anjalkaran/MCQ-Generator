/**
 * PHASE 6 — REFACTORED RESUMABLE BATCH RUNNER
 *
 * Replaces monolithic sequential runner with:
 *   - Independent 10-20 Q batches with explicit state machine
 *   - Pure AbortController 30s bounded HTTP cancellation (no Promise.race)
 *   - Max 3 retries with exponential backoff + jitter + Retry-After header support
 *   - Per-model Circuit Breaker (trips after 3 consecutive 429/503s for 120s)
 *   - Lockfile preventing concurrent checkpoint writes
 *   - Compact per-slice official source context
 *   - Configurable stall watchdog (90s)
 *   - Live docs/academy-v2/PHASE6_PROGRESS.json telemetry
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';

const HARD_CAP_USD = 9.50;
const REQUEST_TIMEOUT_MS = 30_000;
const WATCHDOG_MS = 90_000;
const MAX_RETRIES = 3;
const CB_THRESHOLD = 3;
const CB_COOLDOWN_MS = 120_000;

const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const LOCK_PATH = path.join(SCRATCH_DIR, 'phase6.lock');
const EXPORT_PATH = path.join(SCRATCH_DIR, 'prod-mcq-export.json');
const P5_GEN_PATH = path.join(DOCS_DIR, 'PHASE5_GENERATED_MODEL_QUESTIONS.json');
const P6_GEN_PATH = path.join(DOCS_DIR, 'PHASE6_VERIFIED_MODEL_QUESTIONS.json');
const P6_ARITH_PATH = path.join(DOCS_DIR, 'PHASE6_DETERMINISTIC_ARITHMETIC.json');
const P5A_CP_PATH = path.join(SCRATCH_DIR, 'phase5a-checkpoint.json');
const LEGACY_CP_PATH = path.join(SCRATCH_DIR, 'phase6-waves-checkpoint.json');
const BATCH_CP_PATH = path.join(SCRATCH_DIR, 'phase6-batches-checkpoint.json');
const PROGRESS_PATH = path.join(DOCS_DIR, 'PHASE6_PROGRESS.json');
const FINAL_MODEL_PATH = path.join(DOCS_DIR, 'PHASE6_COMPLETE_MODEL_QUESTIONS.json');

type BatchStatus =
  | 'Pending'
  | 'Generating'
  | 'Generated'
  | 'Verifying'
  | 'Verified'
  | 'Retry required'
  | 'Source required'
  | 'Rejected';

interface BatchRecord {
  batchId: string;
  wave: 'WAVE_3' | 'WAVE_4';
  area: string;
  subtopic: string;
  exams: string[];
  targetCount: number;
  status: BatchStatus;
  attempts: number;
  lastModel?: string;
  lastError?: string;
  candidates?: any[];
  verifiedCount: number;
  updatedAt: string;
}

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
  'gemini-3.6-flash': { inPerM: 0.30, outPerM: 2.50 },
};

const MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

const circuitState: Record<string, { failures: number; openUntil: number }> = {};

function isModelAvailable(model: string): boolean {
  const st = circuitState[model];
  if (!st) return true;
  if (Date.now() >= st.openUntil) {
    st.failures = 0;
    return true;
  }
  return false;
}

function recordModelSuccess(model: string) {
  circuitState[model] = { failures: 0, openUntil: 0 };
}

function recordModelTransientFailure(model: string) {
  const st = circuitState[model] || { failures: 0, openUntil: 0 };
  st.failures++;
  if (st.failures >= CB_THRESHOLD) {
    st.openUntil = Date.now() + CB_COOLDOWN_MS;
    console.warn(`[CircuitBreaker] Model ${model} tripped after ${st.failures} transient failures. Disabled for ${CB_COOLDOWN_MS / 1000}s.`);
  }
  circuitState[model] = st;
}

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
}

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function fetchWithAbort(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`ABORT_TIMEOUT_${timeoutMs}MS`));
  }, timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiBounded(apiKey: string, prompt: string): Promise<{
  parsed: any;
  inTok: number;
  outTok: number;
  costUsd: number;
  model: string;
}> {
  let lastErr: Error = new Error('No available models');
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const available = MODEL_CHAIN.filter(isModelAvailable);
    if (available.length === 0) {
      throw new Error('CIRCUIT_OPEN_ALL_MODELS');
    }
    const model = available[(attempt - 1) % available.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetchWithAbort(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Connection: 'close' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.25 },
          }),
        },
        REQUEST_TIMEOUT_MS
      );

      if (!res.ok) {
        const bodyTxt = (await res.text()).slice(0, 220);
        if (res.status === 429 || res.status === 503 || res.status >= 500) {
          recordModelTransientFailure(model);
          const retryAfterHdr = res.headers.get('retry-after');
          const retryAfterMs = retryAfterHdr && !Number.isNaN(Number(retryAfterHdr))
            ? Math.min(30_000, Number(retryAfterHdr) * 1000)
            : 0;
          const backoffMs = Math.max(retryAfterMs, Math.min(15_000, 2000 * Math.pow(2, attempt - 1))) + Math.floor(Math.random() * 750);
          lastErr = new Error(`HTTP ${res.status} (${model}): ${bodyTxt}`);
          if (attempt < MAX_RETRIES) {
            await new Promise((r) => setTimeout(r, backoffMs));
            continue;
          }
          throw lastErr;
        }
        throw new Error(`HTTP ${res.status} (${model}): ${bodyTxt}`);
      }

      recordModelSuccess(model);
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
      if (lastErr.name === 'AbortError' || String(lastErr.message).includes('ABORT_TIMEOUT')) {
        recordModelTransientFailure(model);
      }
      if (attempt < MAX_RETRIES) {
        const jitter = Math.floor(Math.random() * 600);
        await new Promise((r) => setTimeout(r, 1500 * attempt + jitter));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

function getRelevantSources(area: string): string {
  const kw = area.toLowerCase();
  const matched = OFFICIAL_ACADEMIC_SOURCES.filter((s) => {
    const text = `${s.title} ${(s.applicableExams || []).join(' ')} ${s.amendedProvisionSummary}`.toLowerCase();
    if (kw.includes('ccs') || kw.includes('gds')) return text.includes('gds') || text.includes('conduct') || text.includes('service') || text.includes('leave');
    if (kw.includes('admin procedures')) return text.includes('rti') || text.includes('consumer') || text.includes('tribunal') || text.includes('pmla') || text.includes('act');
    if (kw.includes('it 2.0') || kw.includes('darpan')) return text.includes('ippb') || text.includes('apt') || text.includes('darpan') || text.includes('post office');
    if (kw.includes('general awareness')) return false;
    return true;
  }).slice(0, 4);

  if (matched.length === 0) {
    return 'Standard NCERT / Constitution of India / Official Govt of India reference framework (no fabricated circular numbers).';
  }
  return matched
    .map((s) => `[${s.sourceId}] ${s.title} (${s.orderOrNotificationNo}, eff. ${s.effectiveDate}): ${s.amendedProvisionSummary}`)
    .join('\n');
}

function buildInitialBatches(legacyBySlice: Record<string, number>): BatchRecord[] {
  const defs: Array<{ wave: 'WAVE_3' | 'WAVE_4'; area: string; subtopics: string[]; exams: string[]; target: number }> = [
    { wave: 'WAVE_3', area: 'CCS & GDS Service Rules', subtopics: ['GDS Conduct & Engagement Rules 2020', 'TRCA Slabs & Compassionate Engagement', 'CCS Conduct Rules 1964', 'CCS CCA Rules 1965 Penalties & Appeals', 'CCS Leave Rules (EL, HPL, CL, Child Care)'], exams: ['PA', 'IP', 'GROUP B'], target: 130 },
    { wave: 'WAVE_3', area: 'Departmental Admin Procedures & Acts', subtopics: ['RTI Act 2005 CPIO & Time Limits', 'Consumer Protection Act 2019 & 2021 Rules', 'Administrative Tribunals Act 1985', 'Prevention of Money Laundering (PMLA) KYC', 'FR/SR Pay Fixation & TA Rules'], exams: ['IP', 'GROUP B'], target: 130 },
    { wave: 'WAVE_3', area: 'IT 2.0, APT, DARPAN 2.0 & Philately', subtopics: ['DARPAN 2.0 Rural Handheld Operations', 'APT 2.0 Counter & e-KYC Workflows', 'India Post Payments Bank (IPPB) & AePS', 'eMO, iMO & Digital Payment Acceptance', 'Philately Deposit Account & Commemorative Stamps'], exams: ['POSTMAN', 'PA', 'IP'], target: 120 },
    { wave: 'WAVE_4', area: 'General Awareness (Departmental Syllabus)', subtopics: ['Indian Constitution, Polity & Ethics', 'Indian Geography & Rivers/States', 'Indian Freedom Struggle & Culture', 'Indian Economy, RBI & Budget Basics', 'General Science & Everyday Physics/Biology'], exams: ['MTS', 'POSTMAN', 'PA'], target: 250 },
  ];

  const batches: BatchRecord[] = [];
  let seq = 1;
  for (const d of defs) {
    const done = legacyBySlice[`${d.wave}::${d.area}`] || 0;
    let remaining = Math.max(0, d.target - done);
    let subIdx = 0;
    while (remaining > 0) {
      const batchSize = Math.min(20, remaining);
      batches.push({
        batchId: `P6B-${String(seq++).padStart(3, '0')}`,
        wave: d.wave,
        area: d.area,
        subtopic: d.subtopics[subIdx % d.subtopics.length],
        exams: d.exams,
        targetCount: batchSize,
        status: 'Pending',
        attempts: 0,
        verifiedCount: 0,
        updatedAt: new Date().toISOString(),
      });
      remaining -= batchSize;
      subIdx++;
    }
  }
  return batches;
}

async function runAbortTest(): Promise<void> {
  const server = http.createServer((_req, res) => {
    // Intentionally hold socket open without responding to test AbortController cancellation
    res.writeHead(200, { 'Content-Type': 'application/json' });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const t0 = Date.now();
  let abortedCleanly = false;
  try {
    await fetchWithAbort(`http://127.0.0.1:${addr.port}/slow`, { method: 'POST', body: '{}' }, 350);
  } catch (err: any) {
    const elapsed = Date.now() - t0;
    abortedCleanly = (err?.name === 'AbortError' || String(err?.message).includes('ABORT_TIMEOUT')) && elapsed < 1500;
    console.log(`[AbortTest] Cancelled in ${elapsed}ms | error=${err?.message || err?.name} | PASS=${abortedCleanly}`);
  } finally {
    server.close();
  }
  if (!abortedCleanly) process.exit(1);
}

function acquireLock() {
  if (fs.existsSync(LOCK_PATH)) {
    const info = fs.readFileSync(LOCK_PATH, 'utf8');
    throw new Error(`Lockfile active (${LOCK_PATH}): ${info}`);
  }
  fs.writeFileSync(LOCK_PATH, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
}

function releaseLock() {
  if (fs.existsSync(LOCK_PATH)) fs.unlinkSync(LOCK_PATH);
}

function writeProgress(
  cp: { batches: BatchRecord[]; questions: any[]; spendUsd: number; inTok: number; outTok: number },
  priorSpendUsd: number,
  arithCount: number,
  wave1Count: number,
  legacyCount: number
) {
  const statusCounts: Record<string, number> = {};
  for (const b of cp.batches) {
    statusCounts[b.status] = (statusCounts[b.status] || 0) + 1;
  }
  const summary = {
    updatedAt: new Date().toISOString(),
    totalBatches: cp.batches.length,
    batchStatusCounts: statusCounts,
    wave1Count,
    legacyWave2And3Count: legacyCount,
    deterministicArithmeticCount: arithCount,
    refactoredBatchVerifiedCount: cp.questions.length,
    totalPhase6ModelQuestions: wave1Count + legacyCount + arithCount + cp.questions.length,
    refactoredSpendUsd: cp.spendUsd,
    cumulativePhase5And6SpendUsd: Number((priorSpendUsd + cp.spendUsd).toFixed(6)),
    budgetCapUsd: 10.00,
    batches: cp.batches.map((b) => ({
      batchId: b.batchId,
      wave: b.wave,
      area: b.area,
      subtopic: b.subtopic,
      targetCount: b.targetCount,
      verifiedCount: b.verifiedCount,
      status: b.status,
      attempts: b.attempts,
      lastModel: b.lastModel || null,
      lastError: b.lastError || null,
      updatedAt: b.updatedAt,
    })),
  };
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(summary, null, 2));
}

async function main() {
  if (process.argv.includes('--test-abort')) {
    await runAbortTest();
    return;
  }

  acquireLock();
  process.on('SIGINT', () => {
    releaseLock();
    process.exit(130);
  });

  try {
    const apiKey = loadGeminiKey();
    const raw = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8'));
    const p5Gen = JSON.parse(fs.readFileSync(P5_GEN_PATH, 'utf8')).items || [];
    const p6Gen = JSON.parse(fs.readFileSync(P6_GEN_PATH, 'utf8')).questions || [];
    const arithData = fs.existsSync(P6_ARITH_PATH) ? JSON.parse(fs.readFileSync(P6_ARITH_PATH, 'utf8')).questions || [] : [];
    const legacyCp = fs.existsSync(LEGACY_CP_PATH)
      ? JSON.parse(fs.readFileSync(LEGACY_CP_PATH, 'utf8'))
      : { spendUsd: 0, bySlice: {}, questions: [] };
    const p5a = JSON.parse(fs.readFileSync(P5A_CP_PATH, 'utf8'));
    const priorSpendUsd = Number((p5a.priorSpendUsd + p5a.phase5aSpendUsd + 0.0134 + (legacyCp.spendUsd || 0)).toFixed(6));

    const existingNorms = new Set<string>();
    for (const q of raw.questions as any[]) existingNorms.add(stemNorm(q.question));
    for (const q of p5Gen) existingNorms.add(stemNorm(q.question));
    for (const q of p6Gen) existingNorms.add(stemNorm(q.question));
    for (const q of arithData) existingNorms.add(stemNorm(q.question));
    for (const q of legacyCp.questions || []) existingNorms.add(stemNorm(q.question));

    const cp: {
      spendUsd: number;
      inTok: number;
      outTok: number;
      batches: BatchRecord[];
      questions: any[];
    } = fs.existsSync(BATCH_CP_PATH)
      ? JSON.parse(fs.readFileSync(BATCH_CP_PATH, 'utf8'))
      : {
          spendUsd: 0,
          inTok: 0,
          outTok: 0,
          batches: buildInitialBatches(legacyCp.bySlice || {}),
          questions: [],
        };

    for (const q of cp.questions) existingNorms.add(stemNorm(q.question));

    const saveAll = () => {
      fs.writeFileSync(BATCH_CP_PATH, JSON.stringify(cp, null, 2));
      writeProgress(cp, priorSpendUsd, arithData.length, p5Gen.length + p6Gen.length, (legacyCp.questions || []).length);
    };
    saveAll();

    const maxBatchesArg = process.argv.find((a) => a.startsWith('--max-batches='));
    const maxBatches = maxBatchesArg ? Number(maxBatchesArg.split('=')[1]) : cp.batches.length;
    let processed = 0;

    console.log(`Refactored Batch Runner | PriorCumSpend=$${priorSpendUsd.toFixed(4)} | Batches=${cp.batches.length} | AlreadyVerifiedInRefactored=${cp.questions.length}`);

    for (const batch of cp.batches) {
      if (processed >= maxBatches) break;
      if (batch.status === 'Verified' || batch.status === 'Rejected') continue;
      if (priorSpendUsd + cp.spendUsd + 0.05 >= HARD_CAP_USD) {
        console.log(`HARD SPEND CAP REACHED ($${(priorSpendUsd + cp.spendUsd).toFixed(4)}). Stopping safely.`);
        break;
      }

      processed++;
      const batchStart = Date.now();
      batch.attempts++;
      batch.status = 'Generating';
      batch.updatedAt = new Date().toISOString();
      saveAll();

      const srcCtx = getRelevantSources(batch.area);
      const genPrompt = [
        `Generate ${batch.targetCount} distinct, exam-oriented original MODEL_QUESTIONs for India Post departmental examinations (${batch.exams.join(', ')}) on "${batch.area} — ${batch.subtopic}".`,
        'RULES: 4 plausible options, ONE unambiguously correct answer, 25-45 word explanation, vary difficulty (EASY/MEDIUM/HARD), never invent circular numbers.',
        'SOURCES:',
        srcCtx,
        'Return strict JSON: {"questions":[{"topic":string,"difficulty":"EASY"|"MEDIUM"|"HARD","question":string,"options":[string,string,string,string],"correctAnswer":string,"explanation":string,"officialSourceId":string|null,"officialCitation":string,"effectiveDate":string|null}]}',
      ].join('\n');

      try {
        const gRes = await callGeminiBounded(apiKey, genPrompt);
        cp.inTok += gRes.inTok;
        cp.outTok += gRes.outTok;
        cp.spendUsd = Number((cp.spendUsd + gRes.costUsd).toFixed(6));
        batch.lastModel = gRes.model;

        const rawArr: any[] = Array.isArray(gRes.parsed)
          ? gRes.parsed
          : Array.isArray(gRes.parsed?.questions)
          ? gRes.parsed.questions
          : (Object.values(gRes.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];

        const cands = rawArr.map((c, idx) => ({ ...c, candId: `C${idx + 1}` }));
        if (cands.length === 0) {
          batch.status = 'Retry required';
          batch.lastError = 'Empty candidate array returned';
          batch.updatedAt = new Date().toISOString();
          saveAll();
          continue;
        }

        batch.status = 'Generated';
        batch.candidates = cands;
        batch.updatedAt = new Date().toISOString();
        saveAll();

        if (Date.now() - batchStart > WATCHDOG_MS) {
          batch.status = 'Retry required';
          batch.lastError = `Watchdog exceeded (${WATCHDOG_MS}ms) before verification`;
          saveAll();
          continue;
        }

        batch.status = 'Verifying';
        batch.updatedAt = new Date().toISOString();
        saveAll();

        const verPrompt = [
          'Independently verify each candidate MCQ for factual accuracy, single unambiguous correct answer, 4 distinct options, and honest citation (reject fabricated notification numbers). Keep exact candId.',
          'Return strict JSON: {"verifications":[{"candId":string,"approved":boolean,"reason":string}]}',
          JSON.stringify(cands),
        ].join('\n');

        const vRes = await callGeminiBounded(apiKey, verPrompt);
        cp.inTok += vRes.inTok;
        cp.outTok += vRes.outTok;
        cp.spendUsd = Number((cp.spendUsd + vRes.costUsd).toFixed(6));

        const vArr: any[] = Array.isArray(vRes.parsed)
          ? vRes.parsed
          : Array.isArray(vRes.parsed?.verifications)
          ? vRes.parsed.verifications
          : (Object.values(vRes.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];
        const vMap = new Map(vArr.map((v, idx) => [String(v.candId || `C${idx + 1}`), v]));

        let added = 0;
        for (const c of cands) {
          const v = vMap.get(c.candId);
          const norm = stemNorm(c.question);
          const optsOk = Array.isArray(c.options) && new Set(c.options.map((x: any) => String(x).trim())).size === 4;
          const ansInOpts = optsOk && c.options.some((x: any) => String(x).trim() === String(c.correctAnswer).trim());
          if (v?.approved && norm.length > 18 && !existingNorms.has(norm) && ansInOpts) {
            existingNorms.add(norm);
            cp.questions.push({
              id: `MDL-P6R-${String(cp.questions.length + 1).padStart(4, '0')}`,
              batchId: batch.batchId,
              wave: batch.wave,
              examCategories: batch.exams,
              syllabusArea: batch.area,
              subtopic: batch.subtopic,
              topic: c.topic || batch.area,
              difficulty: c.difficulty || 'MEDIUM',
              question: c.question,
              options: c.options,
              correctAnswer: c.correctAnswer,
              explanation: c.explanation,
              officialSourceId: c.officialSourceId || null,
              officialCitation: c.officialCitation || '',
              effectiveDate: c.effectiveDate || null,
              provenance: 'MODEL_QUESTION',
              verificationStatus: 'INDEPENDENTLY_VERIFIED',
              verificationNote: String(v.reason || 'Verified'),
              status: 'DRAFT',
              createdAt: new Date().toISOString(),
            });
            added++;
          }
        }

        batch.verifiedCount = added;
        batch.candidates = undefined;
        batch.lastError = undefined;
        batch.status = added > 0 ? 'Verified' : 'Rejected';
        batch.updatedAt = new Date().toISOString();
        saveAll();
        console.log(`  [${batch.batchId}] ${batch.area.slice(0, 28)} -> ${batch.status} (+${added}/${batch.targetCount}) | cumSpend=$${(priorSpendUsd + cp.spendUsd).toFixed(4)}`);
      } catch (err: any) {
        const msg = err instanceof Error ? err.message : String(err);
        batch.status = 'Retry required';
        batch.lastError = msg.slice(0, 200);
        batch.updatedAt = new Date().toISOString();
        saveAll();
        console.warn(`  [${batch.batchId}] ${batch.area.slice(0, 28)} -> Retry required (${msg.slice(0, 90)})`);
        if (msg.includes('CIRCUIT_OPEN_ALL_MODELS')) {
          console.warn('[CircuitBreaker] All AI models temporarily open-circuited. Exiting cleanly with all completed batches preserved.');
          break;
        }
      }
    }

    // Consolidate all verified MODEL_QUESTIONs into PHASE6_COMPLETE_MODEL_QUESTIONS.json
    const allModels = [
      ...p5Gen,
      ...p6Gen,
      ...(legacyCp.questions || []),
      ...arithData,
      ...cp.questions,
    ];
    fs.writeFileSync(
      FINAL_MODEL_PATH,
      JSON.stringify(
        {
          consolidatedAt: new Date().toISOString(),
          totalCount: allModels.length,
          breakdown: {
            phase5Wave0: p5Gen.length,
            phase6Wave1: p6Gen.length,
            phase6Wave2And3Legacy: (legacyCp.questions || []).length,
            phase6DeterministicArithmetic: arithData.length,
            phase6RefactoredBatches: cp.questions.length,
          },
          cumulativePhase5And6SpendUsd: Number((priorSpendUsd + cp.spendUsd).toFixed(6)),
          questions: allModels,
        },
        null,
        2
      )
    );
    console.log(`Consolidated MODEL_QUESTIONs: ${allModels.length} | CumSpend=$${(priorSpendUsd + cp.spendUsd).toFixed(4)}`);
  } finally {
    releaseLock();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
