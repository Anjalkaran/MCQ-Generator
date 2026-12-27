# ANJALKARAN — BACKUP & RECOVERY PLAN (C5)

**Status:** Proposal & Runbook Ready (No new billable backup buckets/schedules created without owner approval).

## 1. Pre-Migration Production Backup Procedure
1. **Git Tag:** Create `prod-pre-academy-v2-<YYYYMMDD>` on `master` and `release/book-request-prod`.
2. **Firestore Managed Export (Before Any Production Migration):**
   ```powershell
   gcloud firestore export gs://<approved-backup-bucket>/pre-academy-v2-$(Get-Date -Format yyyyMMdd-HHmm) --project quizwiz-be479
   ```
3. **Firebase Rulesets:** Record active Firestore (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`) and Storage (`d42d5055-0ac2-4644-b54e-751ce16fe9cb`) ruleset IDs.
4. **Estimated Backup Cost:** Cloud Storage Standard (regional) `$0.02/GB-month` + Firestore export reads (`$0.03 per 100,000 documents`). For ~39,000 total documents across 28 collections, one full export is `< $0.05` total.
5. **Restoration Limitations:** `gcloud firestore import` overwrites matching document IDs from the snapshot time (any new student registrations/payments created *after* the export timestamp would not be in the export; therefore, production migrations must occur during a brief maintenance window or use additive-only scripts).
