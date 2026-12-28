# ANJALKARAN — PRODUCTION ROLLBACK CERTIFICATION

**Date:** 28 December 2026
**Project:** `quizwiz-be479`

---

## 1. Targeted Compensating Rollback (`scripts/rollback-prod-academy-schema.ts`)

- **Dry-Run Verified (`task-6496`):** Identified all `1,593` `academySchemaVersion == "2026.12.v1"` user documents with zero mutations.
- **Behavior:** Removes **only** `academySchemaVersion` and `migratedAt` via batched `FieldValue.delete()`, preserving `isPro`, `proValidUntil`, `subscribedCategory`, `examEntitlements`, and any new student signups, subscriptions, or quiz history created after migration.
- **Application Rollback Command:**
  ```powershell
  gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-27-008=100 --region=us-east4 --project=quizwiz-be479
  ```
- **Disaster-Only Full Backup (`gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228`):** Preserved as an emergency disaster-recovery snapshot only (never overwrite live production over organic activity).
