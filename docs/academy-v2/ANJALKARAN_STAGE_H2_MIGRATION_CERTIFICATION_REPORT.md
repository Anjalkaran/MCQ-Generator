# ANJALKARAN — STAGE H2 PRODUCTION BACKUP & MIGRATION CERTIFICATION REPORT

**Date:** 28 December 2026
**Branch:** `stage-h1/launch-prep`
**Preserved Live Production Revision:** `anjalkaran-new-build-2026-12-27-008` (`b47822c9`)
**Status:** **BACKUP & ISOLATED RESTORATION CERTIFIED — STOPPED AT STAGE H2 FINAL PRODUCTION MIGRATION APPROVAL GATE**

---

## 1. Actual Production Backup (`quizwiz-be479`)

| Item | Verified Value |
|---|---|
| Source Database | `projects/quizwiz-be479/databases/(default)` (`nam5`, `FIRESTORE_NATIVE`) |
| Private Backup Bucket | `gs://quizwiz-be479-storage` (`location: US`, `public_access_prevention: enforced`, `uniform_bucket_level_access: true`) |
| Export Path | `gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228` |
| Operation | `projects/quizwiz-be479/databases/(default)/operations/ASA3M2Y0NDA4NWMyN2ItZjZhOC05Zjg0LTNlNTMtYTA0ZmQ0ZWMkGnNlbmlsZXBpcAkKMxI` |
| Export Start / End | `2026-12-28T15:57:59.270118Z` → `2026-12-28T15:58:13.083235Z` (**`SUCCESSFUL`**) |
| Backup Size & Metadata | `1,240,765,991 bytes` (`1.24 GB`), `stage-h2-20261228.overall_export_metadata` verified |
| Retention & Auth/Rules | Retain GCS backup for 30+ days; Firebase Auth (`quizwiz-be479`), `firestore.rules` (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`), and `storage.rules` (`d42d5055-0ac2-4644-b54e-751ce16fe9cb`) preserved separately in Git & Firebase. |

---

## 2. Isolated Restoration Certification (Actual Production Backup)

Restored `gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228` into a **temporary isolated Firestore database** `h2-restore-cert` (`nam5`), verified all `31` collections without touching `(default)` or triggering any external notifications/payments, and **deleted `h2-restore-cert` immediately after verification**:
- **Import Operation:** `projects/quizwiz-be479/databases/h2-restore-cert/operations/AiBjYWFkN2U3YmY3NjMtMDUyYS1jOTg0LTY1MmItNmRkYTZmNTgkGnNlbmlsZXBpcAkKMxI` — **`SUCCESSFUL`** (`2026-12-28T16:06:56.913262Z`, `41,847 / 41,847` documents).
- **Restored Collection Reconciliation (`h2-restore-cert`):**
  - `totalCollections`: **`31`** | `proUsersCount`: **`101`**
  - `users`: **`1,593`** (all `1,592` baseline + `1` organic signup)
  - `mcqHistory`: **`12,531`** | `generatedQuizzes`: **`22,489`** | `bookInterestRequests`: **`45`**
  - `freeClassRegistrations`: `496` | `materialDownloads`: `933` | `downloadHistory`: `286`
  - `studyMaterials`: `27` | `syllabusMaterials`: `86` | `lessons`: `2` | `videoClasses`: `6`
  - `syllabusMCQs`: `105` | `liveTestBank`: `111` | `reasoningBank`: `263` | `categories`: `218` | `topics`: `355`

---

## 3. Migration Script Certification & Repeated Dry Run (`scripts/migrate-prod-to-academy-v2.ts`)

- **Clarification on `configDocsSeeded: 1`:** In `scripts/migrate-prod-to-academy-v2.ts` (lines 96–112), `platformConfig/launchControls` is guarded by `if (!opts.dryRun)`. Therefore `configDocsSeeded: 1` during `dryRun: true` is a **planned count only** — zero writes occurred.
- **Safety Guarantees:** Strictly additive `{ merge: true }` (`academySchemaVersion: "2026.12.v1"`, `migratedAt`), preserves `isPro` (`101` Pro users), `proValidUntil`, `subscribedCategory`, `examEntitlements`, `bookInterestRequests`, and `mcqHistory`; checkpointed (`--checkpoint`) for partial-failure recovery; requires explicit `--execute --confirm-execute --allow-prod-migration`.
- **Repeated Live Dry Run (`task-6411`):** `usersScanned: 1593`, `usersPlannedAdditiveUpdate: 1593`, `usersUpdated: 0`, `configDocsSeeded: 1` (planned), `bookInterestPreserved: 45`, `examHistoryPreserved: 12531`, `errors: []`.

---

## 4. Migration Execution, Rollback & Expenditure

- **Authorized Migration Command (DO NOT RUN WITHOUT OWNER APPROVAL):**
  ```powershell
  npx tsx scripts/migrate-prod-to-academy-v2.ts --project quizwiz-be479 --execute --confirm-execute --allow-prod-migration --checkpoint scratch/prod-migration-checkpoint.json
  ```
- **Rollback:** Instant Cloud Run traffic rollback (`anjalkaran-new-build-2026-12-27-008`) and/or `gcloud firestore import gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228 --project=quizwiz-be479` (note: additive `academySchemaVersion` field is backward-compatible so existing code works without destructive rollback).
- **Actual & Estimated Expenditure (Within `$1.00 USD` Allowance):**
  - Export (`~38.5k` entity reads ≈ `$0.023`) + isolated import (`41,847` entity writes ≈ `$0.075`) + GCS storage (`1.24 GB` US Standard ≈ `$0.025/month`) ≈ **`$0.12 USD` total** (well below `$1.00 USD`).

---

## 5. Remaining Functional Checks & Distributed Upload Safeguards

- **Distributed Concurrent Upload & Aggregate Storage Enforcement:** Implemented `reserveUploadSlotDistributed` (Firestore transaction on `uploadReservations/{bucketName}`) in `src/lib/video/upload-guards.ts` and wired into `src/app/api/video/upload-url/route.ts` (`3/3` unit checks PASS, `TSC: 0`).
- **Remaining Browser-Only Checks (Not Marked Passed):**
  1. Continuous 10-minute live browser idle/playback signed-URL auto-renewal wait (`refreshNonce` + `600s` TTL + `403` expiry verified at unit/R2 level).
  2. Live Google Sign-In browser test with a separate ordinary non-pilot student account (`11/11` pilot security matrix, `401` unauth API checks, and isolated incognito UI denial verified).

---

## 6. Stage H2 Final Production Migration Approval Gate

**Awaiting Explicit Owner Approval To:**
1. Execute `migrate-prod-to-academy-v2.ts` on `quizwiz-be479` (`1,593+` users additive merge).
2. Flip `academyV2PublicEnabled: true` and merge into `master` for Stage H public launch.
3. Separately authorize any commercial activations (Complete Course, Bookstore, GST, `/refund-policy`, CEPT/Nadhee ERP India Post shipping & COD, notifications).
