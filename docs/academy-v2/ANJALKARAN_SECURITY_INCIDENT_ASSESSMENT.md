# ANJALKARAN — SECURITY INCIDENT ASSESSMENT

**Project Audited:** `quizwiz-be479` (Production)  
**Assessment Date:** 2026-12-27

## 1. Exposure Window & Scope
- **Storage (`ruleset c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6`):** Deployed **`2026-07-17T02:51:31Z`** through present. Exposed `/temp-materials/*` to unauthenticated `read, delete` and `/study-materials/*` to public `read` / any-authenticated `write`.
- **Firestore (`ruleset 8ca0a71a-9272-4c6a-962f-a3b147c683a2`):** Current ruleset deployed **`2026-12-26T17:26:05Z`** (superseding earlier permissive `request.auth != null` wildcard ruleset). Protects `bookInterestRequests` and `bookstoreConfig`, but leaves all other collections open to any authenticated Firebase user.

## 2. Cloud Audit Log Findings & Limitations
- Queried `gcloud logging read` on `quizwiz-be479` for `firebaserules.googleapis.com`, `firestore.googleapis.com`, and `storage.googleapis.com`.
- **Observed Logs:** Only `firebaserules.googleapis.com` Admin Activity logs (`CreateRuleset` at `2026-12-26T17:18:19Z` and `UpdateRelease` at `2026-12-26T17:26:05Z` by `shanmugasundaram.tsm@gmail.com`).
- **Critical Logging Limitation:** GCP/Firebase **Data Access audit logs (`DATA_READ` / `DATA_WRITE`)** for Cloud Firestore and Cloud Storage are **disabled by default**. Consequently, the absence of `firestore.googleapis.com` or `storage.googleapis.com` entries in default logs does **not** prove that no unauthorised reads, writes, or deletions occurred during the exposure window.

## 3. Containment & Post-Remediation Status
1. **Completed (Stage B1, `2026-12-27T10:30:53Z`):** Deployed unified `firestore.rules` (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`) and `storage.rules` (`d42d5055-0ac2-4644-b54e-751ce16fe9cb`) to `quizwiz-be479`, closing both P0 exposures.
2. **Post-Deployment Audit (Pending):** Inspect `users` documents in `quizwiz-be479` where `isPro == true` without a corresponding verified `payments` record, and verify `study-materials` object integrity.
3. **Monitoring Proposal:** See `ANJALKARAN_SECURITY_MONITORING_PROPOSAL.md` for cost-conscious `DATA_WRITE` + `ADMIN_READ` logging and alerting (not enabled without owner approval).
