# ANJALKARAN — PRODUCTION R2 VALIDATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Status:** **9/9 PASS (`r2ProdBucketReady: true`)**
**Evidence File:** `docs/academy-v2/ANJALKARAN_PRODUCTION_R2_VALIDATION_EVIDENCE.json`

---

## 1. Infrastructure & Credential Status

| Component | Status | Verified Details |
|---|---|---|
| Production bucket (`anjalkaran-videos-prod`) | **OWNER VERIFIED & LIVE** | `Standard` storage class, `Public access: Disabled`, verified actual location: **`WEUR`**, post-test size: **`0 B`** (`OK`, well within `10 GB` free tier). |
| Production API credentials (`Anjalkaran-R2-Prod`) | **VERIFIED** | All 6 server-only `R2_*` secrets (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_SIGNED_URL_TTL_SECONDS`) stored in `quizwiz-be479` Secret Manager with labels `app=anjalkaran-academy,env=production,managed-by=stage-g`. Zero plaintext `.env.r2.prod.local` on disk. |
| Production connectivity & 9-point suite | **9/9 PASS** | Executed `npx tsx scripts/verify-prod-r2.mjs` (exit `0`). |
| `r2ProdBucketReady` flag (`src/lib/cutover/pilot-gate.ts`) | **`true`** | Updated after 9/9 validation pass (`academyV2PublicEnabled` remains `false`). |

---

## 2. 9-Point Production Verification Results (`npx tsx scripts/verify-prod-r2.mjs`)

| # | Check | Result | Observed Evidence |
|---|---|---|---|
| 0 | Actual bucket location (`GET ?location`) | **PASS** | `location=WEUR` (verified programmatically rather than assuming APAC) |
| 1 | Upload temporary test object (`PUT`) | **PASS** | `PUT _prod_healthcheck/stage-g-probe-1798384739662.txt -> HTTP 200` |
| 2 | Download & HTTP 206 Range (`GET`) | **PASS** | `GET -> HTTP 200, payloadMatch=true, Range -> HTTP 206` |
| 3 | Delete temporary test object (`DELETE`) | **PASS** | `DELETE -> HTTP 204, postDeleteGET -> HTTP 404` (`0 B` remaining) |
| 4 | Cross-bucket isolation | **PASS** | `List anjalkaran-videos-staging with prod token -> HTTP 403` |
| 5 | Private object access (unsigned blocked) | **PASS** | `Unsigned GET -> HTTP 400` |
| 6 | Signed URL generation & expiry/signature | **PASS** | `ttl=60s, tampered=403, modifiedExpiry=403` |
| 7 | Restricted CORS (`https://anjalkaran.in`) | **PASS** | `allowedOrigin=https://anjalkaran.in, untrustedOriginHeader=(blocked)` |
| 8 | Secret Manager access (`quizwiz-be479`) | **PASS** | `Loaded all 6 R2_* secrets from quizwiz-be479 Secret Manager` |
| 9 | Credential redaction in logs & report | **PASS** | `Zero raw credentials in output/report` |

---

## 3. Expenditure & Aggregate Storage Safeguards

- **Cloudflare R2:** `0 B` in `anjalkaran-videos-prod` + `~0.1962 GB` in `anjalkaran-videos-staging` (`~9.80 GB` free account-level allowance remaining).
- **Application Safeguards:** `2 GB` video / `20 MB` auxiliary upload limit (`src/app/api/video/upload-url/route.ts`) and `7 GB` / `9 GB` / `10 GB` Admin warnings (`src/app/api/video/storage-usage/route.ts`).
- **GCP Monitoring:** `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f` (`425 INR` / `~$5.00 USD`, `50%/80%/100%` alerts) active on `quizwiz-be479` (monitors GCP/Secret Manager only; Cloudflare billing notifications are configured separately in Cloudflare Dashboard).
