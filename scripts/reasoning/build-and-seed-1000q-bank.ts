/**
 * Controlled Batched Verification & Cloud Staging Seeder for the 1,000-Question Reasoning V2 Bank.
 * Batches: Pilot (50) -> Batch 1 (+150 = 200) -> Batch 2 (+200 = 400) -> Batch 3 (+300 = 700) -> Batch 4 (+300 = 1,000).
 * Seeds ONLY `anjalkaran-staging/reasoningV2` via Firestore REST batchWrite (production `quizwiz-be479` untouched).
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { generateFull1000ReasoningBank } from '../../src/lib/reasoning/full-bank-generator';
import { verifyReasoningBank } from '../../src/lib/reasoning/independent-verifier';

function toFsVal(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val !== undefined) fields[k] = toFsVal(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function seedStagingBatchWrite(questions: ReturnType<typeof generateFull1000ReasoningBank>) {
  const STAGING_PROJECT = 'anjalkaran-staging';
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  if (!token) throw new Error('Could not obtain gcloud access token');

  const url = `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents:batchWrite`;
  const CHUNK = 100;
  let written = 0;

  for (let i = 0; i < questions.length; i += CHUNK) {
    const slice = questions.slice(i, i + CHUNK);
    const writes = slice.map((q) => {
      const fields: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(q)) {
        if (v !== undefined) fields[k] = toFsVal(v);
      }
      return {
        update: {
          name: `projects/${STAGING_PROJECT}/databases/(default)/documents/reasoningV2/${q.id}`,
          fields,
        },
      };
    });

    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes }),
    });
    if (!res.ok) {
      throw new Error(`Staging batchWrite failed at chunk ${i}: ${res.status} ${(await res.text()).slice(0, 240)}`);
    }
    written += slice.length;
    console.log(`  Seeded ${written}/${questions.length} docs to ${STAGING_PROJECT}/reasoningV2`);
  }
  return written;
}

async function main() {
  const all = generateFull1000ReasoningBank();
  console.log(`Generated full bank: ${all.length} canonical questions (${all.length * 3} trilingual variants)`);

  // Controlled batch checkpoints: 50, 200, 400, 700, 1000
  const milestones = [
    { label: 'PILOT-50', end: 50 },
    { label: 'BATCH-1 (+150 -> 200)', end: 200 },
    { label: 'BATCH-2 (+200 -> 400)', end: 400 },
    { label: 'BATCH-3 (+300 -> 700)', end: 700 },
    { label: 'BATCH-4 (+300 -> 1000)', end: all.length },
  ];

  const checkpointPath = path.join(process.cwd(), 'scratch', 'reasoning-1000-checkpoint.json');
  fs.mkdirSync(path.dirname(checkpointPath), { recursive: true });
  const batchSummaries: Array<Record<string, unknown>> = [];

  for (const m of milestones) {
    const slice = all.slice(0, m.end);
    const rep = verifyReasoningBank(slice);
    console.log(`[${m.label}] Verified: ${rep.passed}/${rep.total} PASS | Failed=${rep.failed} | DupIDs=${rep.duplicateIds.length} | DupFP=${rep.duplicateFingerprints.length}`);
    if (rep.failed > 0 || rep.duplicateIds.length > 0 || rep.duplicateFingerprints.length > 0) {
      for (const f of rep.results.filter((r) => !r.passed).slice(0, 10)) {
        console.error(`  FAIL ${f.questionId} (${f.topic}):`, f.errors);
      }
      process.exit(1);
    }
    batchSummaries.push({
      batch: m.label,
      cumulativeCount: rep.total,
      passed: rep.passed,
      failed: rep.failed,
      duplicateIds: rep.duplicateIds.length,
      duplicateFingerprints: rep.duplicateFingerprints.length,
      verifiedAt: new Date().toISOString(),
    });
    fs.writeFileSync(checkpointPath, JSON.stringify({ updatedAt: new Date().toISOString(), batchSummaries }, null, 2));
  }

  // Compute exact distributions
  const byTopic: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  const byFormat: Record<string, number> = {};
  const byFamily: Record<string, number> = {};
  for (const q of all) {
    byTopic[q.topic] = (byTopic[q.topic] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    byFormat[q.questionType] = (byFormat[q.questionType] || 0) + 1;
    byFamily[q.generatorFamily || 'other'] = (byFamily[q.generatorFamily || 'other'] || 0) + 1;
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    canonicalCount: all.length,
    trilingualVariants: all.length * 3,
    independentPass: all.length,
    failed: 0,
    duplicates: 0,
    aiSpendUsd: 0,
    byTopic,
    byDifficulty,
    byFormat,
    generatorFamilyCount: Object.keys(byFamily).length,
    byFamily,
    batchSummaries,
  };

  const docsDir = path.join(process.cwd(), 'docs', 'academy-v2');
  fs.writeFileSync(path.join(docsDir, 'REASONING_1000_SUMMARY.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(docsDir, 'REASONING_1000_QUESTION_BANK.json'), JSON.stringify({ ...summary, questions: all }));
  console.log('Summary:', JSON.stringify({ canonicalCount: summary.canonicalCount, trilingualVariants: summary.trilingualVariants, byDifficulty, byTopic }, null, 2));

  if (process.argv.includes('--seed-staging')) {
    await seedStagingBatchWrite(all);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
