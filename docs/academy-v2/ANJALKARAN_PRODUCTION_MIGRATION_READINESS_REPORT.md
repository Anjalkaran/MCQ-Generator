# ANJALKARAN — PRODUCTION MIGRATION READINESS REPORT

**Date:** 27 December 2026
**Branch:** `stage-h1/launch-prep`
**Migration Script:** `scripts/migrate-prod-to-academy-v2.ts`
**Rehearsal Result:** **ALL 9 SCENARIOS + IDEMPOTENCY + PROD GUARD PASS** (`verify-stage-c-migration-rehearsal.mjs` executed fresh under `firebase emulators:exec`)

---

## 1. Migration Safety & Idempotency Controls

- **Production Guard:** Blocks writes to `quizwiz-be479` unless explicitly authorized at Stage H cutover.
- **Entitlement Preservation:** Legacy `Pro` and `Test Batch` subscriptions are preserved without downgrade; `bookInterests` and historical `orders` remain untouched.
- **Idempotency:** Re-running `migrate-prod-to-academy-v2.ts` produces zero duplicate documents.
- **Executable Rollback:** Mandatory Firestore managed export (`gcloud firestore export gs://<backup-bucket>/pre-academy-v2-<timestamp> --project=quizwiz-be479`) prior to execution, paired with instant Cloud Run revision rollback (`anjalkaran-new-build-2026-12-27-008` / `007`).

*(No production migration was executed during Stage H1.)*
