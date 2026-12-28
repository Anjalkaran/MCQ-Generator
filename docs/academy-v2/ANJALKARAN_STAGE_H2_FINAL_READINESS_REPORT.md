# ANJALKARAN — STAGE H2 MIGRATION & PUBLIC LAUNCH FINAL READINESS REPORT

**Date:** 28 December 2026
**Branch:** `stage-h1/launch-prep`
**Preserved Live Revision:** `anjalkaran-new-build-2026-12-27-008` (`b47822c9`)
**Status:** **STOPPED AT STAGE H2 PRODUCTION MIGRATION APPROVAL GATE**

---

## 1. Remaining Functional & Safeguard Tests Closed in Stage H2

| Check | Scope & Evidence | Outcome |
|---|---|---|
| Aggregate R2 Storage & Concurrent Upload Safeguards | Implemented `src/lib/video/upload-guards.ts` & wired into `src/app/api/video/upload-url/route.ts` (`MAX_CONCURRENT_ADMIN_UPLOADS = 5`, `429 UPLOAD_CONCURRENCY_LIMIT`; `MAX_AGGREGATE_R2_BYTES = 10 GB`, `403 AGGREGATE_STORAGE_LIMIT_EXCEEDED`). Verified `3/3 PASS` in `scripts/verify-video-renewal-and-r2-guards.ts`. | **PASS** |
| Signed URL TTL & Renewal Window | Verified `600s` TTL bounds (`verify-video-renewal-and-r2-guards.ts`), live `HTTP 403` expired/tampered rejection (`verify-prod-r2.mjs`), and `refreshNonce` pre-expiry timer (`45s` before `expiresAt`) in `video-classroom-player.tsx`. *(10-min continuous live browser idle wait remains unexecuted.)* | **VERIFIED (CODE + TTL/403)** |
| Authenticated Non-Pilot Student Denial | `11/11` (`verify-pilot-access-security.ts`), `401` unauth `/api/cutover/pilot-status` & `/api/video/playback-token`, isolated incognito UI denial. *(Live browser sign-in with a separate ordinary student Google account not run without an owner-supplied ordinary student account.)* | **VERIFIED (SERVER + MATRIX)** |
| Cloudflare Expenditure Monitoring | GCP budget `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f` (`425 INR` / `~$5.00 USD`) active on `quizwiz-be479`; Cloudflare R2 `anjalkaran-videos-prod` at `0.0696 GB / 10 GB` free tier (Cloudflare Dashboard notification configured separately from GCP). | **ACTIVE** |

---

## 2. Live Read-Only Production Firestore Inventory & Non-Mutating Dry Run (`quizwiz-be479`)

### A. Read-Only Collection Inventory (`task-6319`)
- `users`: **`1,592`** | `mcqHistory`: **`12,530`** | `generatedQuizzes`: **`22,488`** | `bookInterestRequests`: **`43`**
- `freeClassRegistrations`: `496` | `materialDownloads`: `933` | `downloadHistory`: `286`
- `categories`: `218` | `topics`: `355` | `syllabi`: `4` | `syllabusAvailability`: `1` | `syllabusMCQs`: `105` | `syllabusMaterials`: `86` | `topicMCQs`: `50` | `liveTestBank`: `111` | `liveTests`: `14` | `reasoningBank`: `263` | `studyMaterials`: `27` | `videoClasses`: `6` | `lessons`: `2` (Stage G pilot lessons)

### B. Non-Mutating Production Migration Dry Run (`task-6331`)
```json
{
  "projectId": "quizwiz-be479",
  "dryRun": true,
  "usersScanned": 1592,
  "usersAlreadyCompatible": 0,
  "usersPlannedAdditiveUpdate": 1592,
  "usersUpdated": 0,
  "configDocsSeeded": 1,
  "bookInterestPreserved": 43,
  "examHistoryPreserved": 12530,
  "errors": []
}
```
- **Expected Database Changes:** Strictly **additive** `academySchemaVersion: "2026.12.v1"` + `migratedAt` on `1,592` `users` docs and `1` `platformConfig/launchControls` doc (`merge: true`). **Zero overwrites** of `isPro`, `proValidUntil`, `subscribedCategory`, `examEntitlements`, `bookInterestRequests` (`43`), or `mcqHistory` (`12,530`).
- **Estimated Downtime:** `0 seconds` (online additive `merge: true` writes).
- **Backup Scope & Estimated Cost:** Full managed Firestore export of `quizwiz-be479` (`< 1 GB`, estimated export + 30-day GCS cost `< $0.20 USD`). Isolated restoration & idempotency verified **9/9 PASS** under `firebase emulators:exec` (`verify-stage-c-migration-rehearsal.mjs`); live GCS backup bucket creation/export awaits owner authorization.

---

## 3. Final Public Launch Execution & Rollback Commands

1. **Pre-Migration Backup (Owner-Authorized):**
   ```powershell
   gcloud firestore export gs://<approved-backup-bucket>/pre-academy-v2-20261228 --project=quizwiz-be479
   ```
2. **Additive Production Migration (Owner-Authorized):**
   ```powershell
   npx tsx scripts/migrate-prod-to-academy-v2.ts --project=quizwiz-be479 --confirm-execute --allow-prod-migration
   ```
3. **Instant Rollback Commands:**
   ```powershell
   gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-27-008=100 --region=us-east4 --project=quizwiz-be479
   # Or full Firestore restore if ever required:
   gcloud firestore import gs://<approved-backup-bucket>/pre-academy-v2-20261228 --project=quizwiz-be479
   ```

---

## 4. Stage H2 Production Migration Approval Gate — Outstanding Owner Decisions

1. **Authorize GCS Backup + Live `migrate-prod-to-academy-v2.ts`** on `quizwiz-be479` (`1,592` users additive merge).
2. **Approve Classroom Content Publication** (`A-EP001` / `B-MATH-EP002` refinement & `syllabusMCQs` promotion).
3. **Authorize Public Cutover** (`academyV2PublicEnabled: true` + `master` merge) separately from **Commercial Activations** (Complete Course, Bookstore, GST `TaxConfig`, `/refund-policy`, CEPT/Nadhee ERP India Post shipping & COD, WhatsApp/Email).
