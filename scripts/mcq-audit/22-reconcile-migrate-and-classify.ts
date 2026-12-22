/**
 * PHASE 6 — DETERMINISTIC MIGRATION, PILOT RECONCILIATION & PER-LANGUAGE QUEUE (§3, §5–§10)
 *
 * $0.00 AI cost. Produces `scratch/mcq-audit/canonical-trilingual-master.json`
 * and prioritized `scratch/mcq-audit/controlled-completion-queue.json`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';
import { validateTranslatedVariant } from '../../src/lib/mcq-audit/trilingual-validator';

const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

type LangStatus =
  | 'REUSE_VALID'
  | 'EXPLANATION_REQUIRED'
  | 'MINOR_CORRECTION'
  | 'AMENDMENT_UPDATE_REQUIRED'
  | 'TRANSLATION_REQUIRED'
  | 'QUARANTINED';

function priorityOf(area: string, isPyq: boolean): number {
  const s = String(area || '').toLowerCase();
  if (/postal operations|mail|delivery|guide|network|philately|postal knowledge/.test(s)) return 1;
  if (/post office act|rules 2024|regulations 2024|admin procedures|rti|consumer|pmla/.test(s)) return 2;
  if (/posb|savings|small savings|sb|rd|td|mis|scss|ppf|ssa|kvp|nsc|mssc/.test(s)) return 3;
  if (/pli|rpli|insurance/.test(s)) return 4;
  if (/ccs|gds|service|conduct|leave|cca|trca/.test(s)) return 5;
  if (/arithmetic|percentage|profit|interest|ratio|average|bodmas|speed/.test(s)) return 6;
  if (/general awareness|polity|geography|history|economy|science/.test(s)) return 7;
  if (isPyq) return 8;
  return 7;
}

async function main() {
  const mig = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'TRANSLATION_MIGRATION_MAPPING.json'), 'utf8'));
  const mq = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'MISSING_TRANSLATION_QUEUE.json'), 'utf8'));
  const comp = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'PHASE6_COMPLETE_MODEL_QUESTIONS.json'), 'utf8'));
  const pilot = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'TRILINGUAL_PILOT_100_RESULTS.json'), 'utf8'));
  const corr = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));

  const migByNorm = new Map<string, any>();
  for (const r of mig.records || []) migByNorm.set(stemNorm(r.question), r);

  const pilotById = new Map<string, any>();
  for (const p of pilot.items || []) {
    // Reconcile MDL-P6R-0220 & validate script purity deterministically
    const opts = Array.isArray(p.options) ? p.options : [];
    const ansIdx = Math.max(0, opts.findIndex((o: any) => String(o).trim() === String(p.correctAnswer).trim()));
    const enObj = { question: p.question, options: opts, correctIndex: ansIdx, solution: p.explanation || '' };
    const taOk = validateTranslatedVariant(enObj, p.translations?.ta, 'ta').valid;
    const hiOk = validateTranslatedVariant(enObj, p.translations?.hi, 'hi').valid;
    pilotById.set(String(p.id), { ...p, _taPilotOk: taOk, _hiPilotOk: hiOk });
  }

  const correctedNorms = new Set((corr.entries || []).map((e: any) => stemNorm(e.originalQuestion)));

  const masterRecords: any[] = [];
  const tasks: any[] = [];
  const statusCounts = {
    ta: {} as Record<string, number>,
    hi: {} as Record<string, number>,
  };
  const inc = (lang: 'ta' | 'hi', st: LangStatus) => {
    statusCounts[lang][st] = (statusCounts[lang][st] || 0) + 1;
  };

  // A. Existing canonical production records (9,397 migrated + remaining from queue)
  for (const r of mig.records || []) {
    const norm = stemNorm(r.question);
    const isCorr = correctedNorms.has(norm);
    const enObj = {
      question: r.question,
      options: r.options || [],
      correctIndex: Math.max(0, (r.options || []).indexOf(r.correctAnswer)),
      solution: r.explanation || '',
    };

    const taVar = r.translations?.ta;
    const hiVar = r.translations?.hi;

    let taStatus: LangStatus = 'TRANSLATION_REQUIRED';
    if (isCorr && taVar) taStatus = 'AMENDMENT_UPDATE_REQUIRED';
    else if (taVar) {
      const v = validateTranslatedVariant(enObj, taVar, 'ta');
      taStatus = v.valid ? 'REUSE_VALID' : v.errors.length === 1 && v.errors[0].includes('solution') ? 'EXPLANATION_REQUIRED' : 'MINOR_CORRECTION';
    }

    let hiStatus: LangStatus = 'TRANSLATION_REQUIRED';
    if (isCorr && hiVar) hiStatus = 'AMENDMENT_UPDATE_REQUIRED';
    else if (hiVar) {
      const v = validateTranslatedVariant(enObj, hiVar, 'hi');
      hiStatus = v.valid ? 'REUSE_VALID' : v.errors.length === 1 && v.errors[0].includes('solution') ? 'EXPLANATION_REQUIRED' : 'MINOR_CORRECTION';
    }

    inc('ta', taStatus);
    inc('hi', hiStatus);

    const rec = {
      id: r.canonicalId,
      source: 'PRODUCTION_MIGRATED',
      topic: r.collections?.[0] || 'Postal Knowledge',
      question: r.question,
      options: r.options,
      correctAnswer: r.correctAnswer,
      explanation: r.explanation,
      taStatus,
      hiStatus,
      translations: {
        ...(taStatus === 'REUSE_VALID' || taStatus === 'EXPLANATION_REQUIRED' ? { ta: taVar } : {}),
        ...(hiStatus === 'REUSE_VALID' || hiStatus === 'EXPLANATION_REQUIRED' ? { hi: hiVar } : {}),
      },
    };
    masterRecords.push(rec);

    const pri = priorityOf(rec.topic, true);
    if (taStatus !== 'REUSE_VALID') {
      tasks.push({ id: rec.id, lang: 'ta', taskType: taStatus, priority: pri, question: r.question, options: r.options, correctAnswer: r.correctAnswer, explanation: r.explanation, existingVariant: taVar || null });
    }
    if (hiStatus !== 'REUSE_VALID') {
      tasks.push({ id: rec.id, lang: 'hi', taskType: hiStatus, priority: pri, question: r.question, options: r.options, correctAnswer: r.correctAnswer, explanation: r.explanation, existingVariant: hiVar || null });
    }
  }

  // B. English-only / minor-correction / amendment-retranslation production items from MISSING_TRANSLATION_QUEUE.json
  const qMap = mq.queue || {};
  const addProdMissing = (arr: any[], taSt: LangStatus, hiSt: LangStatus) => {
    for (const item of arr || []) {
      const id = String(item.uid);
      inc('ta', taSt);
      inc('hi', hiSt);
      masterRecords.push({ id, source: 'PRODUCTION_QUEUE', taStatus: taSt, hiStatus: hiSt });
    }
  };
  addProdMissing(qMap.bothLanguagesRequired, 'TRANSLATION_REQUIRED', 'TRANSLATION_REQUIRED');
  addProdMissing(qMap.minorCorrectionsRequired, 'MINOR_CORRECTION', 'MINOR_CORRECTION');
  addProdMissing(qMap.completeRetranslationRequired, 'AMENDMENT_UPDATE_REQUIRED', 'AMENDMENT_UPDATE_REQUIRED');

  // C. Phase 6 Model Questions (1,448 accepted + 2 quarantined), preferring valid pilot translations
  for (const q of comp.questions || []) {
    if (q.status === 'QUARANTINED') {
      inc('ta', 'QUARANTINED');
      inc('hi', 'QUARANTINED');
      masterRecords.push({ id: q.id, source: 'PHASE6_QUARANTINED', taStatus: 'QUARANTINED', hiStatus: 'QUARANTINED' });
      continue;
    }

    const p = pilotById.get(String(q.id));
    const taStatus: LangStatus = p?._taPilotOk ? 'REUSE_VALID' : 'TRANSLATION_REQUIRED';
    const hiStatus: LangStatus = p?._hiPilotOk ? 'REUSE_VALID' : 'TRANSLATION_REQUIRED';
    inc('ta', taStatus);
    inc('hi', hiStatus);

    const rec = {
      id: q.id,
      source: 'PHASE6_MODEL_QUESTION',
      topic: q.syllabusArea || q.topic || 'Postal Knowledge',
      question: q.question,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      taStatus,
      hiStatus,
      translations: {
        ...(taStatus === 'REUSE_VALID' ? { ta: p.translations.ta } : {}),
        ...(hiStatus === 'REUSE_VALID' ? { hi: p.translations.hi } : {}),
      },
    };
    masterRecords.push(rec);

    const pri = priorityOf(rec.topic, false);
    if (taStatus !== 'REUSE_VALID') {
      tasks.push({ id: rec.id, lang: 'ta', taskType: taStatus, priority: pri, question: q.question, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation, existingVariant: null });
    }
    if (hiStatus !== 'REUSE_VALID') {
      tasks.push({ id: rec.id, lang: 'hi', taskType: hiStatus, priority: pri, question: q.question, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation, existingVariant: null });
    }
  }

  tasks.sort((a, b) => a.priority - b.priority);

  fs.writeFileSync(
    path.join(SCRATCH_DIR, 'canonical-trilingual-master.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), statusCounts, totalRecords: masterRecords.length, records: masterRecords }, null, 2)
  );
  fs.writeFileSync(
    path.join(SCRATCH_DIR, 'controlled-completion-queue.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), totalTasks: tasks.length, tasks }, null, 2)
  );

  console.log('Reconciled Per-Language Statuses:', JSON.stringify(statusCounts));
  console.log('Prioritized Controlled Completion Tasks:', tasks.length);
}

runWithWatchdog(() => main(), 60_000, 'MIGRATE_AND_CLASSIFY')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
