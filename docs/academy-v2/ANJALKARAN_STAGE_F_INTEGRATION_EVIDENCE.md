# ANJALKARAN — STAGE F INTEGRATION EVIDENCE

**Date:** 27 December 2026
**Branch:** `stage-f/cutover-prep`
**Baseline:** `stage-e/release-candidate` (`a2c46749`, tag `stage-f-baseline-a2c46749`)
**Production:** `quizwiz-be479` (UNTOUCHED during Stage F preparation)

---

## 1. Security Rules & Emulator Verification (`task-5749`)

Executed fresh on `stage-f/cutover-prep` against `firestore.rules` and `storage.rules`:

| Suite | Command | Result |
|---|---|---|
| Stage B1 Security Emulator | `node scripts/verify-stage-b1-security-emulator.mjs` | **41/41 PASS** |
| Stage E Expanded Security | `node scripts/verify-stage-e-security-expanded.mjs` | **20/20 PASS** |
| **Combined Security Emulator** | — | **61/61 PASS** |

Verified protections:
- Unauthenticated read/write denials on `users`, `orders`, `bookInterests`, `syllabusMCQs`, `liveTestBank`, `videoLessons`, `studyMaterials`, `shipments`, `notificationLogs`, `refundRequests`, `taxInvoices`, `cutoverFlags`.
- Role-based Admin enforcement (`isAdmin()`) and PII/order isolation.
- Formal examination answer-key protection (`formalExamSubmissions` / `liveTestBank` server-side scoring).
- Storage rules blocking unauthenticated/non-entitled `/study-materials/**` and private paths.

---

## 2. Commercial Workflows & Tax/Refund Integration (`task-5749`)

| Suite | Command | Result |
|---|---|---|
| Stage D Commercial Workflows | `npx tsx scripts/verify-stage-d-commercial-workflows.ts` | **ALL CHECKS PASS** |

Verified modules:
- India Post PIN serviceability, 11-state shipment lifecycle, `codr_cod`/`CODVALUE` calculation, idempotent sandbox booking, manual fallback, and COD reconciliation (`src/lib/shipping/india-post.ts`, `/api/shipping/india-post`).
- Transactional WhatsApp & Email notification templates across 11 events in EN/TA/HI with consent & deduplication (`src/lib/notifications/transactional.ts`, `/api/admin/notifications`).
- Configurable GST/tax engine (`src/lib/billing/tax-engine.ts`), sequential `invoiceCounters`, and refund/cancellation workflow (`/api/admin/refunds`, `/refund-policy`).

---

## 3. Production Migration Rehearsal (`task-5749`)

| Suite | Command | Result |
|---|---|---|
| Stage C Migration Rehearsal | `npx tsx scripts/migrate-prod-to-academy-v2.ts` / `node scripts/verify-stage-c-migration-rehearsal.mjs` | **9/9 SCENARIOS + IDEMPOTENCY + PROD GUARD PASS** |

Verified guarantees:
- Legacy `Pro` and `Test Batch` user entitlements preserved without downgrade.
- Book Interest (`bookInterests`) and existing `orders` preserved untouched.
- Idempotent re-runs produce zero duplicate records.
- Production project guard (`quizwiz-be479`) prevents accidental writes without explicit cutover authorization.

---

## 4. Cloudflare R2 Safeguards & Pilot Gate Code Added in Stage F

1. **Per-File Upload Size Safeguard (`src/app/api/video/upload-url/route.ts`):**
   - Rejects video uploads exceeding `2 GB` (`2 * 1024 * 1024 * 1024` bytes) and thumbnail/subtitle uploads exceeding `20 MB` (`20 * 1024 * 1024` bytes) with HTTP `400` (`UPLOAD_SIZE_LIMIT_EXCEEDED`).
   - Preserves existing Admin authentication (`requireAdmin`) and R2 presigned PUT URL generation.
2. **Storage Usage Warning Thresholds (`src/app/api/video/storage-usage/route.ts`):**
   - Verified `evaluateR2StorageWarnings` monitors `7 GB`, `9 GB`, and `10 GB` thresholds against the Cloudflare R2 `10 GB-month` free tier.
3. **Controlled Cutover Pilot Gate (`src/lib/cutover/pilot-gate.ts`):**
   - `DEFAULT_CUTOVER_FLAGS`: `academyV2PublicEnabled: false`, `pilotAllowlistEmails: []`, `r2ProdBucketReady: false`.
   - `isUserAllowedInAcademyV2Pilot(email, flags)` restricts Academy 2.0 cutover access to explicitly allowlisted pilot users while `academyV2PublicEnabled` is `false`.
4. **Production R2 Bucket (`anjalkaran-videos-prod`):**
   - Status: `BLOCKED_BY_EXTERNAL_CREDENTIAL` (awaiting owner creation of `anjalkaran-videos-prod` + least-privilege token in Cloudflare Dashboard; see `ANJALKARAN_PRODUCTION_R2_PROVISIONING_REPORT.md`).
