import * as fs from 'fs';
import * as path from 'path';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';
import { detectAmendmentImpact } from '../../src/lib/mcq-audit/amendment-engine';

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
  'gemini-2.5-flash': { inPerM: 0.30, outPerM: 2.50 },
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

async function callGemini(apiKey: string, model: string, prompt: string) {
  const t0 = Date.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    // Fallback if model rejects thinkingConfig
    const txt = await res.text();
    if (res.status === 400 && /thinking/i.test(txt)) {
      delete (body.generationConfig as Record<string, unknown>).thinkingConfig;
      const res2 = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res2.ok) throw new Error(`HTTP ${res2.status} (${model}): ${(await res2.text()).slice(0, 300)}`);
      const d2 = (await res2.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
      };
      const ms2 = Date.now() - t0;
      const u2 = d2.usageMetadata || {};
      const in2 = Number(u2.promptTokenCount || 0);
      const out2 = Number(u2.candidatesTokenCount || 0) + Number(u2.thoughtsTokenCount || 0);
      const rate2 = PRICING[model] || PRICING['gemini-3.5-flash'];
      return { parsed: JSON.parse(d2.candidates?.[0]?.content?.parts?.[0]?.text || '{}'), inTok: in2, outTok: out2, costUsd: (in2 / 1e6) * rate2.inPerM + (out2 / 1e6) * rate2.outPerM, ms: ms2 };
    }
    throw new Error(`HTTP ${res.status} (${model}): ${txt.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  };
  const ms = Date.now() - t0;
  const usage = data.usageMetadata || {};
  const inTok = Number(usage.promptTokenCount || 0);
  const outTok = Number(usage.candidatesTokenCount || 0) + Number(usage.thoughtsTokenCount || 0);
  const rate = PRICING[model] || PRICING['gemini-2.5-flash'];
  const costUsd = (inTok / 1e6) * rate.inPerM + (outTok / 1e6) * rate.outPerM;
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return { parsed: JSON.parse(rawText), inTok, outTok, costUsd, ms };
}

function select25CalibrationQuestions(active: RawQuestion[]) {
  const picked = new Map<string, { q: RawQuestion; bucket: string }>();
  const add = (list: RawQuestion[], bucket: string, n: number) => {
    let c = 0;
    for (const q of list) {
      const k = q.normKey || q.uid;
      if (!picked.has(k) && q.question && q.question.trim().length > 12) {
        picked.set(k, { q, bucket });
        c++;
        if (c >= n) break;
      }
    }
  };

  // 1. Direct amendment hits (4)
  const directHits = active.filter((q) => detectAmendmentImpact({ question: q.question, correctAnswer: q.correctAnswer, explanation: q.explanation }).length > 0);
  add(directHits, 'DIRECT_AMENDMENT_HIT', 4);

  // 2. Obsolete provisions ONLY in distractors (not in question stem or correctAnswer) (3)
  const obsoleteDistractor = active.filter((q) => {
    const opts = (q.options || []).join(' ');
    const hasObsoleteInOpt = /1898|registered post|4 lakh|15 lakh/i.test(opts);
    const notInAns = !/1898|registered post|4 lakh|15 lakh/i.test(q.correctAnswer || '');
    return hasObsoleteInOpt && notInAns;
  });
  add(obsoleteDistractor, 'OBSOLETE_DISTRACTOR_ONLY', 3);

  // 3. Previously detected false-positive patterns (e.g., mentions "Post Office Act, 1898" historically or "15 lakh" in another scheme) (2)
  const fpCandidates = active.filter((q) => /post office act.*1898|saving|sukanya/i.test(q.question) && detectAmendmentImpact({ question: q.question, correctAnswer: q.correctAnswer, explanation: q.explanation }).length === 0);
  add(fpCandidates, 'PREVIOUS_FALSE_POSITIVE_PATTERN', 2);

  // 4. Historical PYQs (3)
  add(active.filter((q) => q.isPyq), 'HISTORICAL_PYQ', 3);

  // 5. Missing explanations (3)
  add(active.filter((q) => !q.explanation || q.explanation.trim().length < 20), 'MISSING_EXPLANATION', 3);

  // 6. Current postal statutory questions (3)
  add(active.filter((q) => /post office guide|postal manual|volume|rule|section|gds|parcel|speed post/i.test(q.question) && !q.isPyq), 'CURRENT_POSTAL_STATUTORY', 3);

  // 7. General Awareness (3)
  add(active.filter((q) => /constitution|river|capital|article|governor|parliament|award|nobel/i.test(q.question)), 'GENERAL_AWARENESS', 3);

  // 8. Arithmetic (2)
  add(active.filter((q) => /simple interest|compound interest|percentage|ratio|profit|average|speed|train|km\/h/i.test(q.question)), 'ARITHMETIC', 2);

  // 9. Ambiguous / short / incomplete questions (2)
  add(active.filter((q) => (q.options || []).length < 4 || !q.correctAnswer || q.question.length < 35), 'AMBIGUOUS_OR_INCOMPLETE', 2);

  // Fill up to 25 if any bucket had fewer matches
  if (picked.size < 25) {
    add(active, 'GENERAL_FILL', 25 - picked.size);
  }
  return Array.from(picked.values()).slice(0, 25);
}

async function main() {
  const apiKey = loadGeminiKey();
  const exportPath = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
  const raw = JSON.parse(fs.readFileSync(exportPath, 'utf8')) as { questions: RawQuestion[] };
  const active = raw.questions.filter((q) => q.collection !== 'reasoningBank');
  const sample = select25CalibrationQuestions(active);

  const sourcesText = OFFICIAL_ACADEMIC_SOURCES.map(
    (s) => `[${s.sourceId}] ${s.title} (${s.orderOrNotificationNo}, eff. ${s.effectiveDate}): ${s.amendedProvisionSummary}`
  ).join('\n');

  const prompt = [
    'You are an authoritative academic verifier for India Post departmental examinations (MTS, Postman/MG, PA/SA, IP).',
    'STRICT RULES:',
    '1. Do NOT invent official citations. Use ONLY sourceIds from the OFFICIAL SOURCE REGISTRY below when applicable, or cite well-established arithmetic/logical derivation for math/GA. If a statutory claim lacks an official source in the registry and you cannot be certain, set status="SOURCE_REQUIRED".',
    '2. Do NOT replace old Act names (e.g. Indian Post Office Act 1898) if the question specifically asks a historical fact or if the old Act only appears as an incorrect distractor.',
    '3. For historical PYQs (isPyq=true), NEVER rewrite the historical question stem; if law changed later, set status="VERIFIED_HISTORICAL" and fill currentRuleNote.',
    '4. For missing/short explanations, provide a concise, accurate improvedExplanation.',
    '',
    'OFFICIAL SOURCE REGISTRY:',
    sourcesText,
    '',
    'Return strict JSON: { "results": [ { "uid": string, "status": "VERIFIED_CURRENT"|"VERIFIED_HISTORICAL"|"OUTDATED"|"CORRECTION_REQUIRED"|"AMBIGUOUS"|"SOURCE_REQUIRED"|"INCOMPLETE_EXPLANATION"|"HUMAN_REVIEW_REQUIRED", "correctAnswerVerified": boolean, "suggestedCorrectAnswer": string|null, "officialSourceId": string|null, "officialCitation": string|null, "effectiveDate": string|null, "issue": string|null, "improvedExplanation": string|null, "currentRuleNote": string|null } ] }',
    '',
    'QUESTIONS:',
    JSON.stringify(sample.map(({ q, bucket }) => ({
      uid: q.uid,
      bucket,
      isPyq: Boolean(q.isPyq),
      topic: q.topic || '',
      question: q.question,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    }))),
  ].join('\n');

  console.log(`Running 25-question calibration in 5-question batches (Pass 1: gemini-3.5-flash-lite, Pass 2: gemini-3.5-flash)...`);
  const runBatched = async (model: string) => {
    const allResults: Array<Record<string, unknown>> = [];
    let inTok = 0, outTok = 0, costUsd = 0, ms = 0;
    for (let i = 0; i < sample.length; i += 5) {
      const slice = sample.slice(i, i + 5);
      const p = [
        'You are an authoritative academic verifier for India Post departmental examinations (MTS, Postman/MG, PA/SA, IP).',
        'STRICT RULES:',
        '1. Do NOT invent official citations. Use ONLY sourceIds from the OFFICIAL SOURCE REGISTRY below when applicable, or cite arithmetic/logical derivation for math/GA. If a statutory claim lacks an official source and you cannot be certain, set status="SOURCE_REQUIRED".',
        '2. Do NOT replace old Act names (e.g. Indian Post Office Act 1898) if the question asks a historical fact or if the old Act only appears as an incorrect distractor.',
        '3. For historical PYQs (isPyq=true), NEVER rewrite historical wording; if law changed later, set status="VERIFIED_HISTORICAL" and fill currentRuleNote.',
        '4. For missing/short explanations, provide a concise, accurate improvedExplanation (<=35 words).',
        '',
        'OFFICIAL SOURCE REGISTRY:',
        sourcesText,
        '',
        'Return strict JSON: { "results": [ { "uid": string, "status": "VERIFIED_CURRENT"|"VERIFIED_HISTORICAL"|"OUTDATED"|"CORRECTION_REQUIRED"|"AMBIGUOUS"|"SOURCE_REQUIRED"|"INCOMPLETE_EXPLANATION"|"HUMAN_REVIEW_REQUIRED", "correctAnswerVerified": boolean, "suggestedCorrectAnswer": string|null, "officialSourceId": string|null, "officialCitation": string|null, "effectiveDate": string|null, "issue": string|null, "improvedExplanation": string|null, "currentRuleNote": string|null } ] }',
        '',
        'QUESTIONS:',
        JSON.stringify(slice.map(({ q, bucket }) => ({
          uid: q.uid, bucket, isPyq: Boolean(q.isPyq), topic: q.topic || '',
          question: q.question, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation || '',
        }))),
      ].join('\n');
      const r = await callGemini(apiKey, model, p);
      inTok += r.inTok; outTok += r.outTok; costUsd += r.costUsd; ms += r.ms;
      allResults.push(...(r.parsed.results || []));
      console.log(`  [${model}] batch ${i / 5 + 1}/5 done in ${r.ms}ms (${r.inTok}in/${r.outTok}out, $${r.costUsd.toFixed(5)})`);
    }
    return { parsed: { results: allResults }, inTok, outTok, costUsd, ms };
  };

  const pass1 = await runBatched('gemini-3.5-flash-lite');
  const pass2 = await runBatched('gemini-3.5-flash');

  const p1Map = new Map<string, Record<string, unknown>>((pass1.parsed.results || []).map((r: Record<string, unknown>) => [String(r.uid), r]));
  const p2Map = new Map<string, Record<string, unknown>>((pass2.parsed.results || []).map((r: Record<string, unknown>) => [String(r.uid), r]));

  const validSourceIds = new Set(OFFICIAL_ACADEMIC_SOURCES.map((s) => s.sourceId));
  let exactAgreement = 0;
  let answerAgreement = 0;
  let unsupportedCitationsP1 = 0;
  let unsupportedCitationsP2 = 0;
  let distractorFalsePositivesP1 = 0;
  let distractorFalsePositivesP2 = 0;

  const comparison = sample.map(({ q, bucket }) => {
    const r1 = p1Map.get(q.uid) || {};
    const r2 = p2Map.get(q.uid) || {};
    if (r1.status === r2.status) exactAgreement++;
    if (Boolean(r1.correctAnswerVerified) === Boolean(r2.correctAnswerVerified)) answerAgreement++;
    if (r1.officialSourceId && !validSourceIds.has(String(r1.officialSourceId))) unsupportedCitationsP1++;
    if (r2.officialSourceId && !validSourceIds.has(String(r2.officialSourceId))) unsupportedCitationsP2++;
    if (bucket === 'OBSOLETE_DISTRACTOR_ONLY' && (r1.status === 'OUTDATED' || r1.status === 'CORRECTION_REQUIRED')) distractorFalsePositivesP1++;
    if (bucket === 'OBSOLETE_DISTRACTOR_ONLY' && (r2.status === 'OUTDATED' || r2.status === 'CORRECTION_REQUIRED')) distractorFalsePositivesP2++;
    return { uid: q.uid, bucket, question: q.question.slice(0, 120), correctAnswer: q.correctAnswer, pass1: r1, pass2: r2 };
  });

  const calibrationReport = {
    executedAt: new Date().toISOString(),
    sampleSize: sample.length,
    buckets: sample.reduce<Record<string, number>>((acc, x) => { acc[x.bucket] = (acc[x.bucket] || 0) + 1; return acc; }, {}),
    pass1Model: 'gemini-3.5-flash-lite',
    pass1Usage: { inputTokens: pass1.inTok, outputTokens: pass1.outTok, costUsd: Number(pass1.costUsd.toFixed(6)), latencyMs: pass1.ms },
    pass2Model: 'gemini-3.5-flash',
    pass2Usage: { inputTokens: pass2.inTok, outputTokens: pass2.outTok, costUsd: Number(pass2.costUsd.toFixed(6)), latencyMs: pass2.ms },
    totalCalibrationCostUsd: Number((pass1.costUsd + pass2.costUsd).toFixed(6)),
    projectedFullBank10954Pass1Usd: Number(((pass1.costUsd / 25) * 10954).toFixed(4)),
    projectedFullBank10954Pass2Usd: Number(((pass2.costUsd / 25) * 10954).toFixed(4)),
    qualityMetrics: {
      statusAgreement: `${exactAgreement}/25`,
      answerVerificationAgreement: `${answerAgreement}/25`,
      unsupportedRegistryCitationsP1: unsupportedCitationsP1,
      unsupportedRegistryCitationsP2: unsupportedCitationsP2,
      obsoleteDistractorFalsePositivesP1: distractorFalsePositivesP1,
      obsoleteDistractorFalsePositivesP2: distractorFalsePositivesP2,
    },
    comparison,
  };

  fs.writeFileSync(path.join(process.cwd(), 'scratch', 'mcq-audit', 'calibration-25q-results.json'), JSON.stringify(calibrationReport, null, 2));
  console.log(JSON.stringify({
    pass1Usage: calibrationReport.pass1Usage,
    pass2Usage: calibrationReport.pass2Usage,
    totalCalibrationCostUsd: calibrationReport.totalCalibrationCostUsd,
    projectedFullBank10954Pass1Usd: calibrationReport.projectedFullBank10954Pass1Usd,
    projectedFullBank10954Pass2Usd: calibrationReport.projectedFullBank10954Pass2Usd,
    qualityMetrics: calibrationReport.qualityMetrics,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
