# ANJALKARAN — PRODUCTION BILLING & EXPENDITURE MONITORING REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**GCP Project:** `quizwiz-be479` (Project Number `750766638065`)
**Billing Account:** `013DB9-AD8444-6AECAB` (`INR`)

---

## 1. Google Cloud Billing API & Budget Configuration (COMPLETED)

1. Enabled `billingbudgets.googleapis.com` on `quizwiz-be479` (`Operation: operations/acat.p2-750766638065-6effc7ed-8797-49ba-9199-09b54094c7f4`).
2. Preserved the existing overall project budget:
   - Budget ID: `f1a7b9e3-8991-4a76-a9df-44b7343dfb2c` (`Firebase Project quizwiz-be479`, `5000 INR/month`, thresholds `50%`, `90%`, `100%`).
3. Created dedicated Stage G `$5.00 USD/month` (~`₹425/month`) monitoring budget:
   - **Budget ID:** `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f`
   - **Display Name:** `Anjalkaran Stage G 5USD Monitor (INR 425)`
   - **Scope:** `projects/750766638065` (`quizwiz-be479`), `calendarPeriod: MONTH`
   - **Amount:** `425 INR` (billing account `013DB9-AD8444-6AECAB` operates in `INR`; `425 INR ≈ $5.00 USD`)
   - **Thresholds:**
     - `50%` (`₹212.50` / `~$2.50 USD`)
     - `80%` (`₹340.00` / `~$4.00 USD`)
     - `100%` (`₹425.00` / `~$5.00 USD`)

---

## 2. Cloudflare R2 vs Google Cloud Billing Separation

> [!IMPORTANT]
> **Google Cloud billing alerts (`eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f`) DO NOT automatically monitor Cloudflare R2 charges.**
> - **Google Cloud Billing** monitors GCP resources (`Secret Manager` active secret versions & access operations, `Cloud Run` / `App Hosting`, `Firestore`, `Firebase Storage`).
> - **Cloudflare Billing** monitors `Cloudflare R2` storage (`GB-month`) and Class A / Class B operations separately in the Cloudflare Dashboard (`Manage Account → Billing → Notifications`).
> - **Neither system is a hard spending cap:** Billing alerts send notifications when thresholds are crossed; they do not automatically shut off services.

---

## 3. R2 Standard Pricing Reconciliation & Application Safeguards

- **Official Cloudflare R2 Standard Pricing:**
  - Free tier (account-wide): `10 GB-month` storage, `1,000,000` Class A ops/month, `10,000,000` Class B ops/month, `$0.00` egress.
  - Overage storage rate: `$0.015/GB-month` base R2 Standard (reconciled conservatively at `$0.0185/GB-month` in internal capacity planning).
  - Current staging usage (`anjalkaran-videos-staging`): `~0.1962 GB`, leaving `~9.80 GB` free account-level allowance before any storage charge applies.
- **Google Cloud Secret Manager Pricing:**
  - Free tier: `6` active secret versions/month and `10,000` access operations/month; overage `$0.06/version/month` and `$0.03/10,000 ops`.
- **Application-Level Safeguards Implemented:**
  - `src/app/api/video/upload-url/route.ts`: Per-file upload size limits (`2 GB` max for video, `20 MB` max for thumbnails/subtitles, returning HTTP `400 UPLOAD_SIZE_LIMIT_EXCEEDED`).
  - `src/app/api/video/storage-usage/route.ts`: `evaluateR2StorageWarnings` triggers Admin alerts at `7 GB` (warning), `9 GB` (critical), and `10 GB` (free-tier ceiling).
  - `src/lib/video/r2-client.ts`: Enforces `R2_SIGNED_URL_TTL_SECONDS` (`600s`) and private signed playback only.
