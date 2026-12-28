/**
 * PHASE 6 — STATUTORY ENGLISH CORRECTIONS, UNICODE/GLOSSARY REPAIR & PILOT COMPLETION
 *
 * 1. Applies all §6 statutory English corrections across:
 *    - Post Office Act, 2023 (Sec 16, Sec 3(2), Sec 5)
 *    - CCS (Conduct) Rules, 1964 (Rule 13(2) reporting vs Rule 13(3) prior sanction)
 *    - CCS (CCA) Rules, 1965 (Rule 15(2), Rule 10(6) 90-day review, FR 53 + DA)
 *    - POSB (POSA 2019 ₹500 min balance, 2-adult joint SB, KVP 115m, MSSC 31.03.2025)
 *    - PLI (POLI Rules 2011 Rule 58 revival & medical certificate conditions)
 * 2. Validates all existing pilot translations with deterministic Unicode, glossary &
 *    comma-aware numeric checks; preserves valid items and repairs/completes invalid/pending ones.
 * 3. Reconciles MDL-P6R-0220 & all statuses (one authoritative status per canonical ID).
 * 4. Balances option order with stable optionIds (opt_0..opt_3) across EN/TA/HI.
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
import { validateTranslatedVariant } from '../../src/lib/mcq-audit/trilingual-validator';

const PILOT_CAP_USD = 0.15;
const REQUEST_TIMEOUT_MS = 35_000;
const JOB_MAX_RUNTIME_MS = 480_000;
const MAX_RETRIES = 3;
const BATCH_SIZE = 8;

const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SELECTION_PATH = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_SELECTION.json');
const RESULTS_PATH = path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_RESULTS.json');
const COMPLETE_PATH = path.join(DOCS_DIR, 'PHASE6_COMPLETE_MODEL_QUESTIONS.json');

const PRICING: Record<string, { inPerM: number; outPerM: number }> = {
  'gemini-3.5-flash-lite': { inPerM: 0.10, outPerM: 0.40 },
  'gemini-3.5-flash': { inPerM: 0.30, outPerM: 2.50 },
};

const MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
const cb = new ModelCircuitBreaker(3, 90_000);

function loadGeminiKey(): string {
  const f = path.join(process.cwd(), '.env.gemini.local');
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^GEMINI_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('GEMINI_API_KEY missing');
}

const STATUTORY_PATCHES: Record<
  string,
  { question?: string; options?: string[]; correctAnswer?: string; explanation?: string; officialCitation?: string }
> = {
  'MDL-P6-001': {
    question: 'Under Section 16 of the Post Office Act, 2023, which historic legislative enactment was formally repealed and replaced?',
    explanation: 'Section 16 (Repeal and savings) of the Post Office Act, 2023 (Act No. 43 of 2023, effective 18.06.2024) repealed the Indian Post Office Act, 1898. Distractor rejection: The 1933 Rules were superseded by the Post Office Rules, 2024.',
    officialCitation: 'The Post Office Act, 2023 (Act No. 43 of 2023), Section 16',
  },
  'MDL-P6W-0001': {
    question: 'Which Act was repealed under Section 16 of the Post Office Act, 2023?',
    explanation: 'Section 16 (Repeal and savings) of the Post Office Act, 2023 explicitly repeals the Indian Post Office Act, 1898 w.e.f. 18.06.2024.',
    officialCitation: 'The Post Office Act, 2023 (Act No. 43 of 2023), Section 16',
  },
  'MDL-P6-003': {
    question: 'Under Section 3(2) of the Post Office Act, 2023, who is empowered to make regulations regarding services provided by the Post Office and the charges levied?',
    explanation: 'Section 3(2) of the Post Office Act, 2023 empowers the Director General of Postal Services to make regulations regarding services provided by the Post Office and charges/fees levied for them.',
    officialCitation: 'The Post Office Act, 2023, Section 3(2)',
  },
  'MDL-P6W-0002': {
    question: 'Under Section 3(2) of the Post Office Act, 2023, who is empowered to make regulations regarding postal services and charges?',
    explanation: 'Section 3(2) of the Post Office Act, 2023 empowers the Director General of Postal Services to make regulations concerning services and charges.',
    officialCitation: 'The Post Office Act, 2023, Section 3(2)',
  },
  'MDL-P6-004': {
    question: 'Under Section 5 of the Post Office Act, 2023, what statutory mechanism may the Central Government prescribe standards for?',
    options: ['Addresses and address identifiers', 'Biometric postal thumb impressions', 'Satellite-based tracking codes', 'Aadhaar-linked postal accounts'],
    correctAnswer: 'Addresses and address identifiers',
    explanation: 'Section 5 of the Post Office Act, 2023 empowers the Central Government to prescribe standards for addressing, address identifiers, and usage (distinct from separately introduced administrative digital addressing initiatives).',
    officialCitation: 'The Post Office Act, 2023, Section 5',
  },
  'MDL-P6W-0004': {
    question: 'Section 5 of the Post Office Act, 2023 empowers the Central Government to prescribe standards for which modern location mechanism?',
    options: ['Postal Index Number (PIN) only', 'Addresses and address identifiers', 'Geographic Mail Code', 'Electronic Delivery Point'],
    correctAnswer: 'Addresses and address identifiers',
    explanation: 'Section 5 of the Post Office Act, 2023 covers standards for addresses and address identifiers (distinct from separately introduced digital addressing initiatives).',
    officialCitation: 'The Post Office Act, 2023, Section 5',
  },
  'MDL-P6-053': {
    question: 'Under Rule 13(2) of the CCS (Conduct) Rules, 1964, a Group A Government servant must report to the Government if the value of a gift received on a wedding, anniversary, funeral, or religious function from a near relative or personal friend (having no official dealings) exceeds:',
    options: ['₹7,500', '₹15,000', '₹25,000', '₹50,000'],
    correctAnswer: '₹25,000',
    explanation: 'Rule 13(2) of the CCS (Conduct) Rules, 1964 requires reporting (distinct from prior sanction under Rule 13(3)) when gifts on specified customary occasions from near relatives or personal friends without official dealings exceed ₹25,000 for Group A, ₹15,000 for Group B, and ₹7,500 for Group C.',
    officialCitation: 'CCS (Conduct) Rules, 1964, Rule 13(2) & Rule 13(3)',
  },
  'MDL-P6-052': {
    explanation: 'Under Rule 15(2) of the CCS (CCA) Rules, 1965, if the Disciplinary Authority disagrees with the Inquiry Authority on any article of charge, it must record its tentative reasons for disagreement and forward the inquiry report along with those reasons to the Government servant for written representation before passing final orders.',
    officialCitation: 'CCS (CCA) Rules, 1965, Rule 15(2)',
  },
  'MDL-P6-056': {
    question: 'Under Rule 10(6) of the CCS (CCA) Rules, 1965, within what maximum period from the effective date must an order of suspension be reviewed by the competent authority to remain valid?',
    explanation: 'Rule 10(6) of the CCS (CCA) Rules, 1965 mandates statutory review of suspension before expiry of 90 days (distinct from immediate reporting of suspension by a lower authority to the appointing authority). Without review and extension before 90 days, the suspension ceases to be valid.',
    officialCitation: 'CCS (CCA) Rules, 1965, Rule 10(6)',
  },
  'MDL-P6-059': {
    explanation: 'Under FR 53(1)(a) read with CCS (CCA) Rules, subsistence allowance during the initial period of suspension (up to 90 days) equals the leave salary on half average pay / half pay leave, PLUS Dearness Allowance (DA) admissible on that leave salary.',
    officialCitation: 'Fundamental Rules FR 53(1)(a) & CCS (CCA) Rules, 1965',
  },
  'MDL-P6-018': {
    question: 'Under the Post Office Savings Account Scheme, 2019 (and subsequent amendments), what is the mandatory minimum balance to be maintained in a Post Office Savings Account (POSA) to avoid the annual ₹50 maintenance fee?',
    options: ['₹50', '₹100', '₹500', '₹1,000'],
    correctAnswer: '₹500',
    explanation: 'Under the Post Office Savings Account Scheme, 2019 (G.S.R. 921(E)), the obsolete ₹50 minimum balance rule was replaced with a uniform ₹500 minimum balance across POSA accounts; a ₹50 maintenance fee is deducted at financial year-end if balance is below ₹500.',
    officialCitation: 'Post Office Savings Account Scheme, 2019 (G.S.R. 921(E))',
  },
  'MDL-P6-020': {
    question: 'Under the Post Office Savings Account Scheme, 2019 (G.S.R. 921(E)), how many adults can jointly hold a Post Office Savings Account (Joint A or Joint B), and how does operation continue on death of one holder?',
    options: ['Up to 3 adults; Operation by all surviving holders only', 'Maximum 2 adults; Operation jointly or by survivor', 'Up to 4 adults; Operation solely by first holder', 'Only 1 adult; Joint savings accounts are not permitted'],
    correctAnswer: 'Maximum 2 adults; Operation jointly or by survivor',
    explanation: 'Para 3(1)(b) of the Post Office Savings Account Scheme, 2019 permits a joint savings account by two adults jointly (Joint A: operated jointly; Joint B: operated by either or survivor). Note: Other schemes like TD/MIS allow up to 3 adults, whereas POSA savings is restricted to 2 adults.',
    officialCitation: 'Post Office Savings Account Scheme, 2019, Para 3(1)(b)',
  },
  'MDL-P6-016': {
    explanation: 'Under Ministry of Finance small savings interest notifications effective 01.01.2024 (7.5% p.a. compounded annually), a Kisan Vikas Patra (KVP) investment doubles in 115 months (9 years and 7 months), with no upper investment ceiling.',
    officialCitation: 'Kisan Vikas Patra Scheme, 2019 & MoF Rate Notification (eff. 01.01.2024)',
  },
  'MDL-P6-013': {
    question: 'Under the Mahila Samman Savings Certificate (MSSC) introduced for women and girls (account opening permitted up to March 31, 2025), what were the maximum deposit limit and tenure?',
    explanation: 'Mahila Samman Savings Certificate (MSSC, 2023) had a maximum deposit limit of ₹2 lakh, a 2-year tenure, and 7.5% p.a. quarterly interest. Fresh account opening under this historical one-time scheme was permitted up to March 31, 2025.',
    officialCitation: 'Mahila Samman Savings Certificate Scheme, 2023 (valid up to 31.03.2025)',
  },
  'MDL-P6-040': {
    question: 'Under Rule 58 of the Post Office Life Insurance (POLI) Rules, 2011, within what maximum outer period from the date of first unpaid premium can a lapsed PLI policy generally be revived (subject to payment of arrears with interest and prescribed medical/good-health certification)?',
    options: ['Within 6 months only', 'Within 1 year only', 'Within 5 years from first unpaid premium', 'Within 10 years from first unpaid premium'],
    correctAnswer: 'Within 5 years from first unpaid premium',
    explanation: 'Under Rule 58 of the POLI Rules, 2011, a policy in force <3 years lapses after 6 months unpaid and ≥3 years lapses after 12 months unpaid; it may be revived within 5 years from the first unpaid premium on paying arrears with interest and submitting a prescribed declaration of good health / medical certificate from a registered medical practitioner.',
    officialCitation: 'Post Office Life Insurance Rules, 2011, Rule 58',
  },
};

const FORCE_RETRANSLATE_IDS = new Set([
  ...Object.keys(STATUTORY_PATCHES),
  'MDL-P6-007', 'MDL-P6-008', 'MDL-P6-039', 'MDL-P6-055', 'MDL-P6-042', 'MDL-P6-015',
  'MDL-P6W-0541', 'MDL-P6W-0542', 'MDL-P6R-0210', 'MDL-P6R-0211', 'MDL-P6R-0215',
  'MDL-P6R-0220', 'MDL-P6A-0005', 'topicMCQs::CgPmdiRMb1rK6mLMidSc::190',
]);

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

function balanceItemOptions(item: any, indexSeed: number) {
  const opts: string[] = Array.isArray(item.options) ? [...item.options] : [];
  const taOpts: string[] = Array.isArray(item.translations?.ta?.options) ? [...item.translations.ta.options] : [];
  const hiOpts: string[] = Array.isArray(item.translations?.hi?.options) ? [...item.translations.hi.options] : [];
  if (opts.length !== 4 || taOpts.length !== 4 || hiOpts.length !== 4) return item;

  const curIdx = Math.max(0, opts.findIndex((o) => String(o).trim() === String(item.correctAnswer).trim()));
  const targetSlot = [0, 2, 1, 3, 1, 0, 3, 2][indexSeed % 8];
  if (curIdx === targetSlot) {
    return {
      ...item,
      optionIds: ['opt_0', 'opt_1', 'opt_2', 'opt_3'],
      correctIndex: curIdx,
      correctOptionId: `opt_${curIdx}`,
    };
  }
  const swap = (arr: string[]) => {
    const copy = [...arr];
    const tmp = copy[curIdx];
    copy[curIdx] = copy[targetSlot];
    copy[targetSlot] = tmp;
    return copy;
  };
  return {
    ...item,
    options: swap(opts),
    optionIds: ['opt_0', 'opt_1', 'opt_2', 'opt_3'],
    correctIndex: targetSlot,
    correctOptionId: `opt_${targetSlot}`,
    translations: {
      ta: { ...item.translations.ta, options: swap(taOpts), correctAnswer: swap(taOpts)[targetSlot] },
      hi: { ...item.translations.hi, options: swap(hiOpts), correctAnswer: swap(hiOpts)[targetSlot] },
    },
  };
}

async function main() {
  const apiKey = loadGeminiKey();
  const sel = JSON.parse(fs.readFileSync(SELECTION_PATH, 'utf8'));
  const prevRes = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));
  const complete = JSON.parse(fs.readFileSync(COMPLETE_PATH, 'utf8'));

  // 1. Apply statutory patches to PHASE6_COMPLETE_MODEL_QUESTIONS.json & SELECTION
  for (const q of complete.questions) {
    if (STATUTORY_PATCHES[q.id]) Object.assign(q, STATUTORY_PATCHES[q.id]);
  }
  fs.writeFileSync(COMPLETE_PATH, JSON.stringify(complete, null, 2));

  for (const q of sel.items) {
    if (STATUTORY_PATCHES[q.id]) Object.assign(q, STATUTORY_PATCHES[q.id]);
  }
  fs.writeFileSync(SELECTION_PATH, JSON.stringify(sel, null, 2));

  const budget = new BudgetMonitor(PILOT_CAP_USD);
  let transIn = Number(prevRes.expenditure?.translationInTok || 0);
  let transOut = Number(prevRes.expenditure?.translationOutTok || 0);
  let transUsd = Number(prevRes.expenditure?.translationSpendUsd || 0);
  let verIn = Number(prevRes.expenditure?.verificationInTok || 0);
  let verOut = Number(prevRes.expenditure?.verificationOutTok || 0);
  let verUsd = Number(prevRes.expenditure?.verificationSpendUsd || 0);

  // 2. Validate existing items deterministically; preserve ONLY clean items
  const validMap = new Map<string, any>();
  const needsWork: any[] = [];
  const prevMap = new Map<string, any>((prevRes.items || []).map((x: any) => [String(x.id), x]));

  for (const q of sel.items) {
    const existing = prevMap.get(String(q.id));
    if (!existing || FORCE_RETRANSLATE_IDS.has(String(q.id))) {
      needsWork.push(q);
      continue;
    }
    const opts = Array.isArray(existing.options) ? existing.options : [];
    const ansIdx = Math.max(0, opts.findIndex((o: any) => String(o).trim() === String(existing.correctAnswer).trim()));
    const enObj = { question: existing.question, options: opts, correctIndex: ansIdx, solution: existing.explanation || '' };
    const taVal = validateTranslatedVariant(enObj, existing.translations?.ta, 'ta');
    const hiVal = validateTranslatedVariant(enObj, existing.translations?.hi, 'hi');
    if (taVal.valid && hiVal.valid) {
      validMap.set(String(q.id), { ...existing, authoritativeStatus: 'VERIFIED' });
    } else {
      needsWork.push(q);
    }
  }

  console.log(`Preserved clean items: ${validMap.size}/100 | Repair + remaining queue: ${needsWork.length} | SpendSoFar=$${(transUsd + verUsd).toFixed(5)}/$${PILOT_CAP_USD}`);

  const glossaryBlock = formatGlossaryPromptBlock();
  const failedMap = new Map<string, any>();

  for (let i = 0; i < needsWork.length; i += BATCH_SIZE) {
    try {
      budget.assertWithinBudget(transUsd + verUsd, 0.004);
    } catch (e: any) {
      console.warn(e.message);
      break;
    }

    const batch = needsWork.slice(i, i + BATCH_SIZE);
    const compactInput = batch.map((q) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      const ansIdx = Math.max(0, opts.findIndex((o: any) => String(o).trim() === String(q.correctAnswer).trim()));
      return {
        id: q.id,
        domain: q.pilotDomain,
        question: q.question,
        options: opts,
        correctIndex: ansIdx,
        explanation: q.explanation || '',
      };
    });

    const transPrompt = [
      'Translate these India Post departmental exam MCQs from English into pure, natural Tamil (ta) and Hindi (hi).',
      'STRICT SCRIPT RULE: Tamil MUST use ONLY Tamil script + approved English abbreviations/terms + numbers/symbols (NEVER Bengali/Telugu/Kannada/Devanagari characters). Hindi MUST use ONLY Devanagari + approved English abbreviations + numbers/symbols.',
      'MANDATORY DEPARTMENTAL GLOSSARY:',
      glossaryBlock,
      'PRESERVE ALL numbers, ₹ amounts (e.g. ₹25,000), dates, Section/Rule numbers, and Dearness Allowance (DA) components in explanations.',
      'Return strict JSON: {"translations":[{"id":string,"ta":{"question":string,"options":[string,string,string,string],"solution":string},"hi":{"question":string,"options":[string,string,string,string],"solution":string}}]}',
      JSON.stringify(compactInput),
    ].join('\n');

    try {
      const tRes = await callGemini(apiKey, transPrompt);
      transIn += tRes.inTok;
      transOut += tRes.outTok;
      transUsd = Number((transUsd + tRes.costUsd).toFixed(6));

      const tArr: any[] = Array.isArray(tRes.parsed)
        ? tRes.parsed
        : Array.isArray(tRes.parsed?.translations)
        ? tRes.parsed.translations
        : (Object.values(tRes.parsed || {}).find((v) => Array.isArray(v)) as any[]) || [];
      const tMap = new Map(tArr.map((t, idx) => [String(t.id || batch[idx]?.id), t]));

      for (const q of batch) {
        const t = tMap.get(String(q.id));
        const opts: string[] = Array.isArray(q.options) ? q.options : [];
        const ansIdx = Math.max(0, opts.findIndex((o) => String(o).trim() === String(q.correctAnswer).trim()));
        const enObj = { question: q.question, options: opts, correctIndex: ansIdx, solution: q.explanation || '' };
        const taVal = validateTranslatedVariant(enObj, t?.ta, 'ta');
        const hiVal = validateTranslatedVariant(enObj, t?.hi, 'hi');

        if (taVal.valid && hiVal.valid) {
          validMap.set(String(q.id), {
            id: q.id,
            pilotDomain: q.pilotDomain,
            syllabusArea: q.syllabusArea || q.topic || q.pilotDomain,
            provenance: q.provenance || (q.pilotDomain === 'Historical PYQs' ? 'PYQ' : 'MODEL_QUESTION'),
            difficulty: q.difficulty || 'MEDIUM',
            officialCitation: q.officialCitation || '',
            authoritativeStatus: 'VERIFIED',
            question: q.question,
            options: opts,
            correctAnswer: q.correctAnswer,
            correctIndex: ansIdx,
            explanation: q.explanation || '',
            translations: {
              ta: { question: t.ta.question, options: t.ta.options, correctAnswer: t.ta.options[ansIdx], solution: t.ta.solution },
              hi: { question: t.hi.question, options: t.hi.options, correctAnswer: t.hi.options[ansIdx], solution: t.hi.solution },
            },
            verification: {
              unicodeScriptValidated: true,
              numericMonetaryParityValidated: true,
              glossaryChecked: true,
              verifiedByModel: tRes.model,
            },
          });
          failedMap.delete(String(q.id));
        } else {
          failedMap.set(String(q.id), {
            id: q.id,
            pilotDomain: q.pilotDomain,
            authoritativeStatus: 'REJECTED_BY_VALIDATOR',
            errors: [...taVal.errors, ...hiVal.errors],
          });
        }
      }
      console.log(`  Batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(needsWork.length / BATCH_SIZE)} | TotalClean=${validMap.size}/100 | Failed=${failedMap.size} | Spend=$${(transUsd + verUsd).toFixed(5)}`);
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Batch halted (${msg.slice(0, 100)}). Preserving ${validMap.size} verified items.`);
      if (msg.includes('CIRCUIT_OPEN_ALL_MODELS')) break;
    }
  }

  // 3. Reconcile one authoritative status per ID & balance option positions
  const finalItems = Array.from(validMap.values()).map((it, idx) => balanceItemOptions(it, idx));
  const finalDist: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (const it of finalItems) finalDist[it.correctIndex]++;

  const pendingItems = sel.items
    .filter((q: any) => !validMap.has(String(q.id)) && !failedMap.has(String(q.id)))
    .map((q: any) => ({ id: q.id, pilotDomain: q.pilotDomain, authoritativeStatus: 'PENDING_PROVIDER_AVAILABILITY' }));

  const outPayload = {
    generatedAt: new Date().toISOString(),
    pilotTargetCount: sel.items.length,
    completedCount: finalItems.length,
    failedCount: failedMap.size,
    pendingCount: pendingItems.length,
    answerSlotDistribution: { A: finalDist[0], B: finalDist[1], C: finalDist[2], D: finalDist[3] },
    expenditure: {
      translationInTok: transIn,
      translationOutTok: transOut,
      translationSpendUsd: transUsd,
      verificationInTok: verIn,
      verificationOutTok: verOut,
      verificationSpendUsd: verUsd,
      totalPilotSpendUsd: Number((transUsd + verUsd).toFixed(6)),
      pilotCapUsd: PILOT_CAP_USD,
    },
    failedItems: Array.from(failedMap.values()),
    pendingItems,
    items: finalItems,
  };
  fs.writeFileSync(RESULTS_PATH, JSON.stringify(outPayload, null, 2));
  console.log(`Reconciled Pilot Complete: ${finalItems.length}/100 verified | failed=${failedMap.size} | pending=${pendingItems.length} | dist=${JSON.stringify(outPayload.answerSlotDistribution)} | totalSpend=$${outPayload.expenditure.totalPilotSpendUsd}`);
}

runWithWatchdog(() => main(), JOB_MAX_RUNTIME_MS, 'TRILINGUAL_PILOT_REPAIR')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Pilot repair failed:', err);
    process.exit(1);
  });
