import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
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

async function seedStagingClean(questions: ReturnType<typeof generateFull1000ReasoningBank>) {
  const STAGING_PROJECT = 'anjalkaran-staging';
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const url = `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents:batchWrite`;

  // 1. Delete stale RSN-PILOT-001..050 docs so staging reasoningV2 contains EXACTLY 1,000 clean RSN-V2-* docs
  const delWrites = Array.from({ length: 50 }, (_, i) => ({
    delete: `projects/${STAGING_PROJECT}/databases/(default)/documents/reasoningV2/RSN-PILOT-${String(i + 1).padStart(3, '0')}`,
  }));
  await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: delWrites }),
  });

  // 2. Write all 1,000 revised RSN-V2-0001..1000 docs in 100-doc batches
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
    if (!res.ok) throw new Error(`Staging batchWrite failed at ${i}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    written += slice.length;
    console.log(`  Seeded ${written}/${questions.length} revised docs to ${STAGING_PROJECT}/reasoningV2`);
  }
}

async function main() {
  const all = generateFull1000ReasoningBank();
  const rep = verifyReasoningBank(all);
  console.log(`Generated: ${all.length} canonical (${all.length * 3} trilingual) | Verified: ${rep.passed}/${rep.total} PASS | Failed=${rep.failed} | DupIDs=${rep.duplicateIds.length} | DupFP=${rep.duplicateFingerprints.length}`);

  if (rep.failed > 0 || rep.duplicateIds.length > 0 || rep.duplicateFingerprints.length > 0) {
    for (const f of rep.results.filter((r) => !r.passed).slice(0, 15)) {
      console.error(`  FAIL ${f.questionId} (${f.topic}):`, f.errors);
    }
    process.exit(1);
  }

  // Compute exact distributions & first-50 balance
  const first50Dist = { A: 0, B: 0, C: 0, D: 0 };
  for (const q of all.slice(0, 50)) first50Dist[q.correctOptionId]++;

  const byTopic: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  const byFamily: Record<string, number> = {};
  let withCommonMistake = 0;
  for (const q of all) {
    byTopic[q.topic] = (byTopic[q.topic] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    byFamily[q.generatorFamily || 'other'] = (byFamily[q.generatorFamily || 'other'] || 0) + 1;
    if (q.commonMistake?.en) withCommonMistake++;
  }

  const docsDir = path.join(process.cwd(), 'docs', 'academy-v2');
  const bankPayload = JSON.stringify({
    version: 2,
    generatedAt: new Date().toISOString(),
    canonicalCount: all.length,
    trilingualVariants: all.length * 3,
    independentVerificationPass: rep.passed,
    answerDistribution: rep.answerDistribution,
    byTopic,
    byDifficulty,
    questions: all,
  });
  const sha256 = crypto.createHash('sha256').update(bankPayload).digest('hex');

  fs.writeFileSync(path.join(docsDir, 'REASONING_1000_QUESTION_BANK_REVISED.json'), bankPayload);
  fs.writeFileSync(
    path.join(docsDir, 'REASONING_ANSWER_DISTRIBUTION_BEFORE_AFTER.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        bankSha256: sha256,
        beforeAudit: {
          full1000: { A: 317, B: 176, C: 220, D: 287 },
          first50Pilot: { A: 0, B: 0, C: 0, D: 50 },
          defect: 'Severe Option D bias in pilot (50/50) and skewed LCG distribution across 1,000Q.',
        },
        afterAuditV2: {
          full1000: rep.answerDistribution,
          first50: first50Dist,
          method: '32-bit Murmur3-style avalanche hash Fisher-Yates shuffle + per-attempt server-side shuffling in formal exams.',
        },
        byDifficulty,
        byTopic,
        withCommonMistake,
      },
      null,
      2
    )
  );

  console.log(
    JSON.stringify(
      {
        bankSha256: sha256,
        answerDistribution: rep.answerDistribution,
        first50Dist,
        byDifficulty,
        withCommonMistake,
      },
      null,
      2
    )
  );

  if (process.argv.includes('--seed-staging')) {
    await seedStagingClean(all);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
