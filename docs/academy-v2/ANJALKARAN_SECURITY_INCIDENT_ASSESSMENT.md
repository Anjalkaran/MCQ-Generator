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

## 3. Recommended Containment & Post-Remediation Actions
1. **Immediate (Stage B1 Approval Gate):** Deploy unified `firestore.rules` and `storage.rules` to `quizwiz-be479` (security-rules-only release).
2. **Post-Deployment Audit:** Inspect `users` documents in `quizwiz-be479` where `isPro == true` without a corresponding verified `payments` record, and verify `study-materials` object integrity.
3. **Optional Hardening:** Consider enabling Cloud Audit Data Access logs for sensitive buckets/collections if retention cost is approved.
