# Stage 7 — Staging Backup, Migration & Rollback Rehearsal

- **Status:** **PASS (Executed on Isolated Staging Emulator with Synthetic Data; Production Untouched)**
- **Evidence:** `docs/academy-v2/94_STAGE7_EVIDENCE_MANIFEST.json` (`backupRestoreRehearsal`)

## Actual Rehearsal Measurements (`verify-stage7.mjs`)
1. **Export Snapshot:** Captured synthetic staging collections (`users=12`, `payments=1`, `examHistory=2`, `lessons=2`).
2. **Simulated Content Rollback / Deletion:** Deleted `lessons/lesson-b-math-ep001` (`midLessonsCount=1`).
3. **Restore Verification:** Restored `lessons/lesson-b-math-ep001` from snapshot (`restoredLessonsCount=2`) with 100% field parity.
4. **Compatibility Verification:** Existing synthetic `users` (`12`), `payments` (`1`), and `examHistory` (`2`) records remained intact throughout.
- **Cloud Staging (`gcloud firestore export/import`) Rehearsal:** **BLOCKED** until `anjalkaran-staging` project is created with owner approval.
