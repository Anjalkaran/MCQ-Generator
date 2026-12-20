/**
 * ANJALKARAN ACADEMY 2.0 — PHASE 5 TWO-TIER FULL-BANK AI ACADEMIC AUDIT
 *
 * - Strictly READ-ONLY against production export (`scratch/mcq-audit/prod-mcq-export.json`).
 * - Excludes archived legacy `reasoningBank` (263 base64 PNG records; 0 cross-collection overlap).
 * - Audits all 10,954 unique active canonical questions in Priority Order (P1 -> P5).
 * - Tier 1: `gemini-3.5-flash-lite` ($0.10/1M in, $0.40/1M out) across all 10,954 canonical questions.
 * - Tier 2 (Independent Verification): `gemini-3.5-flash` ($0.30/1M in, $2.50/1M out) on ALL P1 Direct
 *   Amendment Hits + ALL Tier-1 flagged corrections/outdated/ambiguous/unverified answers.
 * - Hard budget ceiling: $10.00 USD total (including $0.031903 calibration already spent); stops cleanly
 *   before exceeding $9.20 USD to reserve room for syllabus-gap MODEL QUESTION generation.
 * - Resumable checkpoint saved continuously to `scratch/mcq-audit/phase5-full-audit-checkpoint.json`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';
import { detectAmendmentImpact } from '../../src/lib/mcq-audit/amendment-engine';

const EXPORT_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
const CHECKPOINT_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'phase5-full-audit-checkpoint.json');
const CALIBRATION_COST_USD = 0.031903;
const AUDIT_SPEND_CAP_USD = 9.00; // Leaves $1.00 headroom below $10.00 cap for calibration + MODEL_QUESTION gen

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
};

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing in .env.gemini.local');
}

interface RawQuestion {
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
  examYear?: string;
  isAmendmentSensitive?: boolean;
}

interface CanonicalItem extends RawQuestion {
  linkedUids: string[];
  priority: 1 | 2 | 3 | 4 | 5;
  deterministicHits: string[];
}

interface AuditFinding {
  uid: string;
  status: string;
  correctAnswerVerified: boolean;
  suggestedCorrectAnswer?: string | null;
  officialSourceId?: string | null;
  officialCitation?: string | null;
  effectiveDate?: string | null;
  issue?: string | null;
  improvedExplanation?: string | null;
  currentRuleNote?: string | null;
  model: string;
  auditedAt: string;
}

interface Checkpoint {
  startedAt: string;
  updatedAt: string;
  calibrationSpendUsd: number;
  pass1InputTokens: number;
  pass1OutputTokens: number;
  pass1SpendUsd: number;
  pass2InputTokens: number;
  pass2OutputTokens: number;
  pass2SpendUsd: number;
  retries: number;
  failedBatches: number;
  pass1: Record<string, AuditFinding>;
  pass2: Record<string, AuditFinding>;
}

function loadCheckpoint(): Checkpoint {
  if (fs.existsSync(CHECKPOINT_PATH)) {
    return JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8')) as Checkpoint;
  }
  return {
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    calibrationSpendUsd: CALIBRATION_COST_USD,
    pass1InputTokens: 0,
    pass1OutputTokens: 0,
    pass1SpendUsd: 0,
    pass2InputTokens: 0,
    pass2OutputTokens: 0,
    pass2SpendUsd: 0,
    retries: 0,
    failedBatches: 0,
    pass1: {},
    pass2: {},
  };
}

function saveCheckpoint(cp: Checkpoint) {
  cp.updatedAt = new Date().toISOString();
  fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(cp));
}

function totalSpend(cp: Checkpoint): number {
  return cp.calibrationSpendUsd + cp.pass1SpendUsd + cp.pass2SpendUsd;
}

async function callGeminiWithRetry(apiKey: string, model: string, prompt: string, cp: Checkpoint) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  for (let attempt = 1; attempt <= 5; attempt++) {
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
        if ((res.status === 429 || res.status >= 500) && attempt < 5) {
          cp.retries++;
          const waitMs = res.status === 429 ? 15000 * attempt : 3000 * attempt;
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
      };
      const u = data.usageMetadata || {};
      const inTok = Number(u.promptTokenCount || 0);
      const outTok = Number(u.candidatesTokenCount || 0) + Number(u.thoughtsTokenCount || 0);
      const rate = PRICING[model] || PRICING['gemini-3.5-flash'];
      const costUsd = (inTok / 1e6) * rate.inPerM + (outTok / 1e6) * rate.outPerM;
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(rawText) as { results?: Array<Record<string, unknown>> };
      return { results: parsed.results || [], inTok, outTok, costUsd };
    } catch (err) {
      if (attempt < 3) {
        cp.retries++;
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exhausted retries');
}

function buildActivePriorityQueue(): CanonicalItem[] {
  const raw = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8')) as { questions: RawQuestion[] };
  const active = raw.questions.filter((q) => q.collection !== 'reasoningBank');
  const map = new Map<string, CanonicalItem>();

  for (const q of active) {
    const k = q.normKey || q.uid;
    if (!map.has(k)) {
      const hits = detectAmendmentImpact({ question: q.question, correctAnswer: q.correctAnswer, explanation: q.explanation });
      let priority: 1 | 2 | 3 | 4 | 5 = 5;
      if (hits.length > 0) priority = 1;
      else if (q.isAmendmentSensitive) priority = 2;
      else if (!q.explanation || q.explanation.trim().length < 20) priority = 3;
      else if (q.isPyq) priority = 4;
      map.set(k, { ...q, linkedUids: [q.uid], priority, deterministicHits: hits.map((h) => h.amendmentId) });
    } else {
      map.get(k)!.linkedUids.push(q.uid);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.priority - b.priority);
}

const SOURCES_CTX = OFFICIAL_ACADEMIC_SOURCES.map(
  (s) => `[${s.sourceId}] ${s.title} (${s.orderOrNotificationNo}, eff. ${s.effectiveDate}): ${s.amendedProvisionSummary}`
).join('\n');

const VALID_SOURCE_IDS = new Set(OFFICIAL_ACADEMIC_SOURCES.map((s) => s.sourceId));

function buildPrompt(batch: CanonicalItem[], isSecondPass: boolean): string {
  return [
    isSecondPass
      ? 'You are an INDEPENDENT SENIOR ACADEMIC VERIFIER for India Post departmental examinations (MTS, Postman/MG, PA/SA, IP). Double-check statutory amendments, historical applicability, and answer accuracy.'
      : 'You are an academic verifier for India Post departmental examinations (MTS, Postman/MG, PA/SA, IP).',
    'RULES:',
    '1. NEVER invent citations. Use ONLY sourceIds from OFFICIAL SOURCE REGISTRY when directly applicable, or arithmetic/logical derivation for math/GA. If uncertain on statutory law, set status="SOURCE_REQUIRED".',
    '2. Do NOT flag old Act names (e.g. Post Office Act 1898, IPC) if asked historically or appearing only in wrong distractors.',
    '3. For PYQs (isPyq=true), NEVER rewrite historical wording; if law changed later, set status="VERIFIED_HISTORICAL" + currentRuleNote.',
    '4. If explanation is missing/weak (<20 chars), write a concise improvedExplanation (<=35 words).',
    '5. Keep JSON compact and valid.',
    '',
    'OFFICIAL SOURCE REGISTRY:',
    SOURCES_CTX,
    '',
    'Return strict JSON: {"results":[{"uid":string,"status":"VERIFIED_CURRENT"|"VERIFIED_HISTORICAL"|"OUTDATED"|"CORRECTION_REQUIRED"|"AMBIGUOUS"|"SOURCE_REQUIRED"|"INCOMPLETE_EXPLANATION"|"HUMAN_REVIEW_REQUIRED","correctAnswerVerified":boolean,"suggestedCorrectAnswer":string|null,"officialSourceId":string|null,"officialCitation":string|null,"effectiveDate":string|null,"issue":string|null,"improvedExplanation":string|null,"currentRuleNote":string|null}]}',
    '',
    'QUESTIONS:',
    JSON.stringify(
      batch.map((q) => ({
        uid: q.uid,
        isPyq: Boolean(q.isPyq),
        topic: q.topic || '',
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: (q.explanation || '').slice(0, 260),
      }))
    ),
  ].join('\n');
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T, idx: number) => Promise<void>) {
  let nextIdx = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

async function main() {
  const apiKey = loadGeminiKey();
  const queue = buildActivePriorityQueue();
  const cp = loadCheckpoint();

  const pCounts = [1, 2, 3, 4, 5].map((p) => queue.filter((q) => q.priority === p).length);
  console.log(`Active Canonical Queue: ${queue.length} | P1=${pCounts[0]}, P2=${pCounts[1]}, P3=${pCounts[2]}, P4=${pCounts[3]}, P5=${pCounts[4]}`);
  console.log(`Starting from checkpoint: Pass1=${Object.keys(cp.pass1).length}, Pass2=${Object.keys(cp.pass2).length}, CumSpend=$${totalSpend(cp).toFixed(4)}`);

  // ==========================================================================
  // PASS 1: gemini-3.5-flash-lite across ALL 10,954 active canonical questions
  // ==========================================================================
  const pass1Pending = queue.filter((q) => !cp.pass1[q.uid]);
  const p1Batches: CanonicalItem[][] = [];
  for (let i = 0; i < pass1Pending.length; i += 40) {
    p1Batches.push(pass1Pending.slice(i, i + 40));
  }

  let p1Done = 0;
  let capHit = false;
  if (p1Batches.length > 0) {
    console.log(`Running Pass 1 (gemini-3.5-flash-lite): ${pass1Pending.length} questions in ${p1Batches.length} batches (concurrency=2, paced)...`);
    await runPool(p1Batches, 2, async (batch) => {
      if (capHit || totalSpend(cp) + 0.02 >= AUDIT_SPEND_CAP_USD) {
        capHit = true;
        return;
      }
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const { results, inTok, outTok, costUsd } = await callGeminiWithRetry(apiKey, 'gemini-3.5-flash-lite', buildPrompt(batch, false), cp);
        cp.pass1InputTokens += inTok;
        cp.pass1OutputTokens += outTok;
        cp.pass1SpendUsd = Number((cp.pass1SpendUsd + costUsd).toFixed(6));
        const now = new Date().toISOString();
        for (const r of results) {
          const uid = String(r.uid || '');
          if (!uid) continue;
          const srcId = r.officialSourceId && VALID_SOURCE_IDS.has(String(r.officialSourceId)) ? String(r.officialSourceId) : null;
          cp.pass1[uid] = {
            uid,
            status: String(r.status || 'VERIFIED_CURRENT'),
            correctAnswerVerified: Boolean(r.correctAnswerVerified),
            suggestedCorrectAnswer: r.suggestedCorrectAnswer ? String(r.suggestedCorrectAnswer) : null,
            officialSourceId: srcId,
            officialCitation: r.officialCitation ? String(r.officialCitation) : null,
            effectiveDate: r.effectiveDate ? String(r.effectiveDate) : null,
            issue: r.issue ? String(r.issue) : null,
            improvedExplanation: r.improvedExplanation ? String(r.improvedExplanation) : null,
            currentRuleNote: r.currentRuleNote ? String(r.currentRuleNote) : null,
            model: 'gemini-3.5-flash-lite',
            auditedAt: now,
          };
        }
      } catch (err) {
        cp.failedBatches++;
        console.error('Pass 1 batch error:', err instanceof Error ? err.message : err);
      }
      p1Done++;
      if (p1Done % 20 === 0 || p1Done === p1Batches.length) {
        saveCheckpoint(cp);
        console.log(`  [Pass 1] ${p1Done}/${p1Batches.length} batches | audited=${Object.keys(cp.pass1).length}/${queue.length} | cumSpend=$${totalSpend(cp).toFixed(4)}`);
      }
    });
    saveCheckpoint(cp);
  }

  // ==========================================================================
  // PASS 2: Independent Verification (gemini-3.5-flash) on P1 + Flagged Items
  // ==========================================================================
  const pass2Targets = queue.filter((q) => {
    if (cp.pass2[q.uid]) return false;
    if (q.priority === 1) return true; // All direct amendment hits MUST get Pass 2
    const p1 = cp.pass1[q.uid];
    if (!p1) return false;
    return (
      !p1.correctAnswerVerified ||
      p1.status === 'OUTDATED' ||
      p1.status === 'CORRECTION_REQUIRED' ||
      p1.status === 'AMBIGUOUS' ||
      p1.status === 'HUMAN_REVIEW_REQUIRED'
    );
  });

  const p2Batches: CanonicalItem[][] = [];
  for (let i = 0; i < pass2Targets.length; i += 15) {
    p2Batches.push(pass2Targets.slice(i, i + 15));
  }

  console.log(`Pass 2 Independent Verification (gemini-3.5-flash): ${pass2Targets.length} high-priority/flagged questions in ${p2Batches.length} batches | Budget remaining: $${(AUDIT_SPEND_CAP_USD - totalSpend(cp)).toFixed(4)}`);
  let p2Done = 0;
  await runPool(p2Batches, 2, async (batch) => {
    // Pre-check worst-case batch cost (~$0.04) before dispatching
    if (capHit || totalSpend(cp) + 0.04 >= AUDIT_SPEND_CAP_USD) {
      capHit = true;
      return;
    }
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const { results, inTok, outTok, costUsd } = await callGeminiWithRetry(apiKey, 'gemini-3.5-flash', buildPrompt(batch, true), cp);
      cp.pass2InputTokens += inTok;
      cp.pass2OutputTokens += outTok;
      cp.pass2SpendUsd = Number((cp.pass2SpendUsd + costUsd).toFixed(6));
      const now = new Date().toISOString();
      for (const r of results) {
        const uid = String(r.uid || '');
        if (!uid) continue;
        const srcId = r.officialSourceId && VALID_SOURCE_IDS.has(String(r.officialSourceId)) ? String(r.officialSourceId) : null;
        cp.pass2[uid] = {
          uid,
          status: String(r.status || 'VERIFIED_CURRENT'),
          correctAnswerVerified: Boolean(r.correctAnswerVerified),
          suggestedCorrectAnswer: r.suggestedCorrectAnswer ? String(r.suggestedCorrectAnswer) : null,
          officialSourceId: srcId,
          officialCitation: r.officialCitation ? String(r.officialCitation) : null,
          effectiveDate: r.effectiveDate ? String(r.effectiveDate) : null,
          issue: r.issue ? String(r.issue) : null,
          improvedExplanation: r.improvedExplanation ? String(r.improvedExplanation) : null,
          currentRuleNote: r.currentRuleNote ? String(r.currentRuleNote) : null,
          model: 'gemini-3.5-flash',
          auditedAt: now,
        };
      }
    } catch (err) {
      cp.failedBatches++;
      console.error('Pass 2 batch error:', err instanceof Error ? err.message : err);
    }
    p2Done++;
    if (p2Done % 10 === 0 || p2Done === p2Batches.length) {
      saveCheckpoint(cp);
      console.log(`  [Pass 2] ${p2Done}/${p2Batches.length} batches | verified=${Object.keys(cp.pass2).length} | cumSpend=$${totalSpend(cp).toFixed(4)}`);
    }
  });

  saveCheckpoint(cp);
  console.log(`PHASE 5 AUDIT COMPLETE: Pass1=${Object.keys(cp.pass1).length}/${queue.length} | Pass2=${Object.keys(cp.pass2).length} | TotalSpend=$${totalSpend(cp).toFixed(4)} / $10.00 | CapHit=${capHit}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
