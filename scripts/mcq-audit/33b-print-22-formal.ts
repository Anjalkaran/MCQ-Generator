import * as fs from 'fs';
import * as path from 'path';

const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');
const corrReg = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));
const recon = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'final-reconciliation-28-and-inventory.json'), 'utf8'));

for (const e of corrReg.entries) {
  const r = recon.reconciled28.find((x: any) => x.registerIndex === e.registerIndex);
  if (r?.classification === 'FORMAL_EXAM_RESERVED') {
    console.log(JSON.stringify({
      r: e.registerIndex,
      uid: e.uid,
      verdict: e.revalidationVerdict,
      hist: e.historicalPyqPreserved,
      q: e.originalQuestion,
      origAns: e.originalAnswer,
      sugAns: e.suggestedCorrectAnswer,
      src: e.officialSourceId,
      cit: e.officialCitation,
      eff: e.effectiveDate,
      note: e.currentRuleNote,
    }));
  }
}
