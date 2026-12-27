# ANJALKARAN — SECURITY MONITORING & DATA ACCESS LOGGING PROPOSAL

**Project:** `quizwiz-be479`  
**Status:** Proposal Only (No billable logging enabled without owner approval).

---

## 1. Current Logging Coverage & Limitations
- **Enabled by Default:** Admin Activity audit logs (`firebaserules.googleapis.com` ruleset creation and release updates, IAM changes).
- **Disabled by Default:** Cloud Firestore and Cloud Storage **Data Access audit logs (`DATA_READ`, `DATA_WRITE`, `ADMIN_READ`)**.
- **Impact:** Historical unauthorised reads or `/temp-materials/*` deletions cannot be proven or disproven from existing logs.

## 2. Cost-Conscious Logging Recommendation
1. **Enable `ADMIN_READ` + `DATA_WRITE` first (not high-volume `DATA_READ` on public/catalog collections):**
   - Captures all document writes/deletes and admin reads across Firestore & Storage without logging every student MCQ read.
   - **Estimated Cost:** Google Cloud Logging grants **50 GiB/month free** per project (`$0.50/GiB` thereafter). With `DATA_WRITE` + `ADMIN_READ` only (excluding high-volume `DATA_READ`), monthly volume is estimated under ~2–5 GiB (within the 50 GiB free tier for current traffic).
2. **Retention & Privacy:**
   - Default `_Default` log bucket retention: **30 days** (`$0` extra).
   - Mask/avoid logging PII payloads in application logs (`bookInterestRequests`, `users`, `payments`).
3. **Recommended Alerts (Cloud Monitoring):**
   - Alert on `firebaserules.googleapis.com` `UpdateRelease` outside planned maintenance.
   - Alert on unexpected spikes in `PERMISSION_DENIED` responses or Admin role/claim changes (`SetIamPolicy`, `SetCustomUserClaims`).
