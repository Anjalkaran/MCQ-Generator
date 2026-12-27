import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

export interface MigrationOptions {
  projectId: string;
  dryRun: boolean;
  confirmExecute: boolean;
  allowProdMigration: boolean;
  checkpointPath?: string;
}

export interface MigrationReconciliation {
  projectId: string;
  dryRun: boolean;
  startedAt: string;
  completedAt: string;
  usersScanned: number;
  usersAlreadyCompatible: number;
  usersPlannedAdditiveUpdate: number;
  usersUpdated: number;
  configDocsSeeded: number;
  bookInterestPreserved: number;
  examHistoryPreserved: number;
  errors: string[];
}

export async function runAdditiveMigration(
  db: admin.firestore.Firestore,
  opts: MigrationOptions
): Promise<MigrationReconciliation> {
  if (!opts.projectId) {
    throw new Error('Explicit --project <projectId> is required.');
  }
  if (!opts.dryRun && !opts.confirmExecute) {
    throw new Error('Refusing live execution without --confirm-execute.');
  }
  if (!opts.dryRun && opts.projectId === 'quizwiz-be479' && !opts.allowProdMigration) {
    throw new Error('Production migration on quizwiz-be479 is blocked unless --allow-prod-migration is explicitly passed.');
  }

  const startedAt = new Date().toISOString();
  const processedIds = new Set<string>();
  if (opts.checkpointPath && fs.existsSync(opts.checkpointPath)) {
    try {
      const cp = JSON.parse(fs.readFileSync(opts.checkpointPath, 'utf8'));
      for (const id of cp.processedUserIds || []) processedIds.add(String(id));
    } catch {
      // Ignore corrupt checkpoint
    }
  }

  const [usersSnap, interestSnap, historySnap, launchSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('bookInterestRequests').count().get(),
    db.collection('mcqHistory').count().get(),
    db.collection('platformConfig').doc('launchControls').get(),
  ]);

  let usersPlannedAdditiveUpdate = 0;
  let usersUpdated = 0;
  let usersAlreadyCompatible = 0;
  const errors: string[] = [];

  for (const doc of usersSnap.docs) {
    if (processedIds.has(doc.id)) {
      usersAlreadyCompatible += 1;
      continue;
    }
    const data = doc.data() || {};
    // Additive-only compatibility marker; NEVER overwrites isPro, proValidUntil, subscribedCategory, or examEntitlements
    if (data.academySchemaVersion === '2026.12.v1') {
      usersAlreadyCompatible += 1;
      processedIds.add(doc.id);
      continue;
    }

    usersPlannedAdditiveUpdate += 1;
    if (!opts.dryRun) {
      try {
        await doc.ref.set(
          {
            academySchemaVersion: '2026.12.v1',
            migratedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        usersUpdated += 1;
        processedIds.add(doc.id);
      } catch (e: any) {
        errors.push(`user:${doc.id}:${e?.message || 'unknown'}`);
      }
    }
  }

  let configDocsSeeded = 0;
  if (!launchSnap.exists) {
    if (!opts.dryRun) {
      await db.collection('platformConfig').doc('launchControls').set(
        {
          testBatch: { MTS: 'OPEN', POSTMAN: 'OPEN', PA: 'OPEN' },
          completeCourse: { MTS: 'COMING_SOON', POSTMAN: 'COMING_SOON', PA: 'COMING_SOON' },
          bookInterest: { MTS: 'OPEN', POSTMAN: 'OPEN', PA: 'OPEN' },
          bookSales: { MTS: 'COMING_SOON', POSTMAN: 'COMING_SOON', PA: 'COMING_SOON' },
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    configDocsSeeded += 1;
  }

  if (opts.checkpointPath && !opts.dryRun) {
    fs.mkdirSync(path.dirname(opts.checkpointPath), { recursive: true });
    fs.writeFileSync(
      opts.checkpointPath,
      JSON.stringify({ updatedAt: new Date().toISOString(), processedUserIds: Array.from(processedIds) }, null, 2)
    );
  }

  return {
    projectId: opts.projectId,
    dryRun: opts.dryRun,
    startedAt,
    completedAt: new Date().toISOString(),
    usersScanned: usersSnap.size,
    usersAlreadyCompatible,
    usersPlannedAdditiveUpdate,
    usersUpdated,
    configDocsSeeded,
    bookInterestPreserved: interestSnap.data().count,
    examHistoryPreserved: historySnap.data().count,
    errors,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (flag: string) => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const projectId = getArg('--project') || '';
  const execute = args.includes('--execute');
  const confirmExecute = args.includes('--confirm-execute');
  const allowProdMigration = args.includes('--allow-prod-migration');
  const checkpointPath = getArg('--checkpoint');

  if (!admin.apps.length) {
    admin.initializeApp({ projectId });
  }
  runAdditiveMigration(admin.firestore(), {
    projectId,
    dryRun: !execute,
    confirmExecute,
    allowProdMigration,
    checkpointPath,
  })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(res.errors.length > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error('Migration aborted:', err.message);
      process.exit(1);
    });
}
