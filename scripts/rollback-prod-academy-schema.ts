/**
 * Targeted compensating rollback for Stage H2.3 additive Academy 2.0 schema fields.
 * Removes ONLY `academySchemaVersion` and `migratedAt` from `users` documents without
 * touching `isPro`, `proValidUntil`, `subscribedCategory`, `examEntitlements`, or any new student activity.
 *
 * Usage (ONLY if explicitly authorized by owner):
 *   npx tsx scripts/rollback-prod-academy-schema.ts --project quizwiz-be479 --execute --confirm-rollback
 */
import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseDb } from '../src/lib/firebase-admin';

async function main() {
  const args = process.argv.slice(2);
  const execute = args.includes('--execute') && args.includes('--confirm-rollback');
  const db = getFirebaseDb();
  const snap = await db.collection('users').where('academySchemaVersion', '==', '2026.12.v1').get();

  if (!execute) {
    console.log(JSON.stringify({ dryRun: true, targetedUsersCount: snap.size }, null, 2));
    return;
  }

  let reverted = 0;
  const batchSize = 400;
  for (let i = 0; i < snap.docs.length; i += batchSize) {
    const batch = db.batch();
    for (const doc of snap.docs.slice(i, i + batchSize)) {
      batch.update(doc.ref, {
        academySchemaVersion: FieldValue.delete(),
        migratedAt: FieldValue.delete(),
      });
      reverted += 1;
    }
    await batch.commit();
  }
  console.log(JSON.stringify({ dryRun: false, revertedUsersCount: reverted }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
