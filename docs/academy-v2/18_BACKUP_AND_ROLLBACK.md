# 18 — Backup, Migration & Rollback Plan

## Production Data Protection Rules
- **Branch Isolation:** All Academy 2.0 development occurs on `academy-v2`. `master` remains untouched until explicit owner approval.
- **Zero Destructive Writes:** Existing collections (`users`, `examHistory`, `studyMaterials`, `syllabusMCQs`, `videoClasses`, `syllabi`, `bookmarks`, `userPlanners`, `feedback`, `mcqReports`) are never deleted or overwritten destructively.
- **Additive Schema Only:** New collections (`lessons`, `videoProgress`, `mistakeHistory`, `payments`, `paymentEvents`, `subscriptionPlans`, `amendments`, `pyqPapers`, `auditLogs`, `userDevices`, `dailyChallenges`) are additive.

## Pre-Production Backup Procedure
1. Export Firestore database to a dedicated GCS backup bucket before any migration:
   ```bash
   gcloud firestore export gs://<BACKUP_BUCKET>/pre-v2-$(date +%Y%m%d-%H%M%S)
   ```
2. Export Firebase Auth users metadata:
   ```bash
   firebase auth:export auth-backup.json --format=JSON
   ```
3. Snapshot current `firestore.rules`, `storage.rules`, and `apphosting.yaml`.
4. Perform a **restore rehearsal** into a staging Firebase project and verify user counts, subscription `proValidUntil` dates, `examHistory` records, and `syllabusMCQs` integrity.

## Rollback Procedure
1. **Application Rollback:** Revert Firebase App Hosting / Hosting rollout to the previous `master` revision (zero-downtime traffic shift).
2. **Rules Rollback:** Redeploy backed-up `firestore.rules` and `storage.rules`.
3. **Data Safety:** Because all Academy 2.0 fields and collections are additive and backward-compatible with v1, rolling back the application code does not break v1 reads or writes.
