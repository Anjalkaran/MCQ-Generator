import fs from 'fs';
import path from 'path';

const QUEUE_PATH = path.resolve('scratch/mcq-audit/controlled-completion-queue.json');
const CP_PATH = path.resolve('scratch/mcq-audit/controlled-completion-checkpoint.json');
const LOCK_PATH = path.resolve('scratch/mcq-audit/translation-recovery.lock');
const STATUS_PATH = path.resolve('scratch/mcq-audit/translation-recovery-status.json');

// H5.4 StageSpend ($0.203870) + remaining approved H5.3/H5.4 priority allowance ($1.678220) = $1.882090
const PRIORITY_STAGE_CAP_USD = 1.882090;
const MODEL = 'gemini-3.5-flash-lite';
const IN_PRICE_PER_M = 0.075;
const OUT_PRICE_PER_M = 0.30;
const BATCH_SIZE = 5;
const SOFT_STOP_MS = 240_000; // 4m max per cron run

function loadGeminiKey(): string {
  const envPath = path.resolve('.env.gemini.local');
  const line = fs.readFileSync(envPath, 'utf8').split(/\r?\n/).find((l) => l.startsWith('GEMINI_API_KEY='));
  if (!line) throw new Error('GEMINI_API_KEY missing in .env.gemini.local');
  return line.split('=', 2)[1].trim().replace(/^["']|["']$/g, '');
}

function acquireLock(): boolean {
  if (fs.existsSync(LOCK_PATH)) {
    try {
      const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
      const ageMs = Date.now() - (lock.startedAtMs || 0);
      if (ageMs < 600_000) {
        try {
          process.kill(lock.pid, 0);
          console.log(`Active worker PID ${lock.pid} holds lock (${Math.round(ageMs / 1000)}s old). Exiting cleanly.`);
          return false;
        } catch {
          // Stale PID
        }
      }
    } catch {
      // Corrupt lock
    }
  }
  fs.writeFileSync(LOCK_PATH, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString(), startedAtMs: Date.now() }));
  return true;
}

function releaseLock() {
  try {
    if (fs.existsSync(LOCK_PATH)) fs.unlinkSync(LOCK_PATH);
  } catch {}
}

function isEligibleNonFormalNonIp(t: any): boolean {
  const id = String(t.id || '');
  if (id.startsWith('liveTestBank::')) return false;
  if (t.ipOnly === true || t.exam === 'IP' || t.examCategory === 'IP') return false;
  return true;
}

function isPureScript(text: string, lang: 'ta' | 'hi'): boolean {
  const badRe = lang === 'ta' ? /[\u0900-\u097F\u0600-\u06FF\u4E00-\u9FFF]/ : /[\u0B80-\u0BFF\u0600-\u06FF\u4E00-\u9FFF]/;
  const reqRe = lang === 'ta' ? /[\u0B80-\u0BFF]/ : /[\u0900-\u097F]/;
  return reqRe.test(text) && !badRe.test(text);
}

async function probeGemini(apiKey: string): Promise<{ ok: boolean; retryAfterSec?: number; status?: number }> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'OK' }] }] }),
    });
    if (res.ok) return { ok: true };
    const ra = Number(res.headers.get('retry-after') || '0');
    return { ok: false, status: res.status, retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function translateBatch(apiKey: string, batch: any[]): Promise<{ items: any[]; costUsd: number; inTok: number; outTok: number }> {
  const lang = batch[0].lang === 'hi' ? 'hi' : 'ta';
  const langName = lang === 'hi' ? 'Hindi (हिन्दी)' : 'Tamil (தமிழ்)';
  const payload = batch.map((t) => ({
    key: `${t.id}::${t.lang}`,
    question: t.question,
    options: t.options,
    correctAnswer: t.correctAnswer,
    explanation: t.explanation || '',
  }));

  const prompt = `Translate these Indian Postal Examination MCQs into ${langName}.
RULES:
1. Keep legitimate official English abbreviations/statutory identifiers (e.g., G.S.R., CCS, UPU, DARPAN 2.0, CN 22, CN 23, Speed Post).
2. NEVER use ${lang === 'ta' ? 'Devanagari/Hindi' : 'Tamil'}, Arabic, or Chinese/CJK characters.
3. Return ONLY a JSON array of objects with keys: "key", "question", "options" (4 strings), "correctAnswer" (verbatim from options), "solution" (non-empty explanation in ${langName}).
Input: ${JSON.stringify(payload)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
  });

  if (res.status === 429 || res.status === 503) {
    const ra = Number(res.headers.get('retry-after') || '0');
    const err: any = new Error(`HTTP_${res.status}`);
    err.status = res.status;
    err.retryAfterSec = Number.isFinite(ra) && ra > 0 ? ra : undefined;
    throw err;
  }
  if (!res.ok) throw new Error(`HTTP_${res.status}`);

  const data: any = await res.json();
  const usage = data.usageMetadata || {};
  const inTok = usage.promptTokenCount || 0;
  const outTok = usage.candidatesTokenCount || 0;
  const costUsd = (inTok * IN_PRICE_PER_M + outTok * OUT_PRICE_PER_M) / 1_000_000;
  const items = JSON.parse(data.candidates[0].content.parts[0].text);
  return { items: Array.isArray(items) ? items : [], costUsd, inTok, outTok };
}

async function main() {
  if (!acquireLock()) return;
  try {
    const apiKey = loadGeminiKey();
    const probe = await probeGemini(apiKey);
    if (!probe.ok) {
      const status = {
        timestamp: new Date().toISOString(),
        state: 'DEFERRED_PROVIDER_QUOTA',
        probeStatus: probe.status,
        retryAfterSec: probe.retryAfterSec || null,
      };
      fs.writeFileSync(STATUS_PATH, JSON.stringify(status, null, 2));
      console.log(`Probe failed (HTTP ${probe.status}). Exiting cleanly until next scheduled run.`);
      return;
    }

    const qData = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
    const cp = JSON.parse(fs.readFileSync(CP_PATH, 'utf8'));
    const doneSet = new Set<string>(cp.doneKeys || []);
    const retryKeySet = new Set<string>((cp.retryQueue || []).map((r: any) => (typeof r === 'string' ? r : r.key)));

    const eligible = (qData.tasks || []).filter((t: any) => isEligibleNonFormalNonIp(t) && !doneSet.has(`${t.id}::${t.lang}`));
    const retryFirst = eligible.filter((t: any) => retryKeySet.has(`${t.id}::${t.lang}`));
    const pendingRest = eligible.filter((t: any) => !retryKeySet.has(`${t.id}::${t.lang}`));
    const ordered = [...retryFirst, ...pendingRest];

    console.log(`Recovery Worker | EligibleRemaining=${ordered.length} (RetryFirst=${retryFirst.length}) | Spend=$${cp.spendUsd.toFixed(5)}/$${PRIORITY_STAGE_CAP_USD.toFixed(5)}`);

    if (ordered.length === 0) {
      fs.writeFileSync(STATUS_PATH, JSON.stringify({ timestamp: new Date().toISOString(), state: 'COMPLETED_ALL_ELIGIBLE', spendUsd: cp.spendUsd }, null, 2));
      return;
    }

    const startMs = Date.now();
    let consecutiveFailures = 0;
    let completedThisRun = 0;
    let idx = 0;

    while (idx < ordered.length && Date.now() - startMs < SOFT_STOP_MS) {
      if (cp.spendUsd >= PRIORITY_STAGE_CAP_USD - 0.02) {
        console.log(`Expenditure ceiling reached ($${cp.spendUsd.toFixed(5)} / $${PRIORITY_STAGE_CAP_USD.toFixed(5)}). Stopping.`);
        break;
      }
      const firstLang = ordered[idx].lang;
      const batch: any[] = [];
      while (idx < ordered.length && batch.length < BATCH_SIZE && ordered[idx].lang === firstLang) {
        batch.push(ordered[idx++]);
      }

      try {
        const res = await translateBatch(apiKey, batch);
        consecutiveFailures = 0;
        cp.spendUsd = Number((cp.spendUsd + res.costUsd).toFixed(6));
        cp.inTok = (cp.inTok || 0) + res.inTok;
        cp.outTok = (cp.outTok || 0) + res.outTok;

        const byKey = new Map(res.items.map((x: any) => [x.key, x]));
        for (const t of batch) {
          const k = `${t.id}::${t.lang}`;
          const tr = byKey.get(k);
          const allText = tr ? `${tr.question || ''} ${(tr.options || []).join(' ')} ${tr.solution || ''}` : '';
          if (
            tr &&
            Array.isArray(tr.options) &&
            tr.options.length === 4 &&
            tr.options.includes(tr.correctAnswer) &&
            (tr.solution || '').trim().length >= 5 &&
            isPureScript(allText, t.lang === 'hi' ? 'hi' : 'ta')
          ) {
            cp.results[k] = { question: tr.question, options: tr.options, correctAnswer: tr.correctAnswer, solution: tr.solution };
            doneSet.add(k);
            cp.doneKeys.push(k);
            cp.completedFullOrRepair = (cp.completedFullOrRepair || 0) + 1;
            completedThisRun++;
          }
        }
        fs.writeFileSync(CP_PATH, JSON.stringify(cp, null, 2));
      } catch (err: any) {
        consecutiveFailures++;
        if (err.retryAfterSec) {
          console.log(`Provider Retry-After ${err.retryAfterSec}s (HTTP ${err.status}). Stopping run cleanly.`);
          break;
        }
        if (consecutiveFailures >= 3) {
          console.log(`Circuit breaker tripped after ${consecutiveFailures} failures (${err.message}). Exiting cleanly.`);
          break;
        }
        await new Promise((r) => setTimeout(r, 2000 * Math.pow(2, consecutiveFailures)));
      }
    }

    fs.writeFileSync(
      STATUS_PATH,
      JSON.stringify(
        {
          timestamp: new Date().toISOString(),
          state: ordered.length - completedThisRun === 0 ? 'COMPLETED_ALL_ELIGIBLE' : 'PAUSED_CHECKPOINT_SAVED',
          completedThisRun,
          totalDone: cp.doneKeys.length,
          spendUsd: cp.spendUsd,
        },
        null,
        2
      )
    );
    console.log(`Worker finished | +${completedThisRun} | TotalDone=${cp.doneKeys.length} | Spend=$${cp.spendUsd.toFixed(5)}`);
  } finally {
    releaseLock();
  }
}

main().catch((e) => {
  console.error(e);
  releaseLock();
  process.exit(1);
});
