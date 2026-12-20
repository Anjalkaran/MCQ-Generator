import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const STAGING_PROJECT = 'anjalkaran-staging';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');

function toFsVal(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) fields[k] = toFsVal(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function setDocRest(token, docPath, obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) fields[k] = toFsVal(v);
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/${docPath}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': STAGING_PROJECT, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`PATCH ${docPath} failed: HTTP ${res.status}`);
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const inv = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'EXISTING_MCQ_BANK_INVENTORY.json'), 'utf8'));
  const pilot = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'MCQ_VERIFICATION_PILOT_EVIDENCE.json'), 'utf8'));
  const corrections = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'EXISTING_MCQ_CORRECTION_REGISTER.json'), 'utf8'));

  await setDocRest(token, 'mcqAuditMeta/latest', {
    totalRecords: inv.totalQuestionRecords,
    uniqueQuestions: inv.uniqueNormalizedQuestions,
    pyqCandidates: inv.pyqCandidatesCount,
    duplicateRecords: inv.duplicateCandidateRecords,
    missingReferences: inv.withoutOfficialReference,
    amendmentSensitive: inv.amendmentVerificationCandidates,
    directAmendmentHits: pilot.fullBankAmendmentImpactedCount,
    pilotAudited: pilot.pilotSampleSize,
    proposedCorrections: corrections.length,
    generatedModelQuestions: pilot.generatedModelQuestionsCount,
    lastAuditAt: pilot.generatedAt,
    nextScheduledAudit: 'Paused — Awaiting Owner Approval',
    automationMode: 'MODE_1_AUDIT_ONLY',
    paused: true,
  });

  for (const c of corrections) {
    await setDocRest(token, `mcqAuditCorrections/${c.correctionId}`, c);
  }
  for (const q of pilot.generatedModelQuestions) {
    await setDocRest(token, `mcqAuditGenerated/${q.questionId}`, q);
  }
  console.log(`SEEDED STAGING AUDIT DATA INTO ${STAGING_PROJECT}: 1 summary, ${corrections.length} corrections, ${pilot.generatedModelQuestions.length} generated MODEL_QUESTIONs.`);
}

main().catch((e) => {
  console.error('Seed staging audit failed:', e);
  process.exit(1);
});
