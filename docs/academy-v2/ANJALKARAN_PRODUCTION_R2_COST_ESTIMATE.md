# ANJALKARAN — PRODUCTION CLOUDFLARE R2 & SECRET MANAGER COST ESTIMATE

**Date:** 27 December 2026  
**Proposed Bucket:** `anjalkaran-videos-prod` (Cloudflare R2 Standard Storage, APAC, Public Development URL disabled)  
**Exchange Rate Assumption:** `1 USD ≈ ₹85.00 INR` (illustrative; actual billing in USD).

---

## 1. Verified Provider Pricing

### Cloudflare R2 Standard Storage (Verified Current Pricing)
- **Monthly Free Tier:** First **10 GB-month** storage, **1,000,000 Class A** ops (`PUT`/`LIST`), **10,000,000 Class B** ops (`GET`/`HEAD`).
- **Standard Storage (above 10 GB):** **`$0.0185 / GB-month`** (~`₹1.57 / GB-month`). *(Updated from `$0.015/GB-month` for new PAYG subscriptions Jan 2027 / existing March 2027.)*
- **Class A Ops (above 1M):** `$4.50 / million`.
- **Class B Ops (above 10M):** `$0.36 / million`.
- **Internet Egress (Video Streaming Bandwidth):** **`$0.00` (100% Free)**.

### Google Cloud Secret Manager (`quizwiz-be479`)
- **Monthly Free Tier:** **6** active secret versions + **10,000** access operations.
- **Above Free Tier:** **`$0.06 / active secret version / month`** (~`₹5.10`) + `$0.03 / 10,000` access operations.
- **R2 Secrets Required:** `5` secrets (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`) — fits within or near the 6-version free tier if old versions are destroyed and secrets are cached in server runtime env.

## 2. Estimated Monthly Expenditure (USD & INR)

| Library Scale | Storage Size | Monthly Streaming | Est. R2 Cost | Est. Secret Manager | Total Est. / Month |
|---|---:|---|---:|---:|---:|
| **Initial Launch (Pilot / ~30 videos)** | `5 GB` | `100 GB` egress (`$0`) | **$0.00** *(within 10 GB free)* | **$0.00–$0.30** | **$0.00–$0.30** (`₹0–₹26`) |
| **Growth (~150 trilingual videos)** | `30 GB` | `1 TB` egress (`$0`) | **$0.37** (`20 GB × $0.0185`) | **$0.30** | **$0.67** (`~₹57`) |
| **Full Academy (~500 trilingual videos)** | `100 GB` | `5 TB` egress (`$0`) | **$1.67** (`90 GB × $0.0185`) | **$0.30** | **$1.97** (`~₹168`) |

**Recommended Owner Expenditure Limit:** **`$5.00 USD / month` (~`₹425 / month`)** for `anjalkaran-videos-prod` + Secret Manager.
- **Account-Level Free-Tier Reconciliation:** Staging (`anjalkaran-videos-staging`) currently consumes `~0.1962 GB` (`12` objects), leaving **`~9.80 GB`** of the **`10 GB/month`** account-level free tier available for initial production assets.
- **Threshold Nature (Monitoring vs Hard Cap):** Neither Cloudflare R2 PAYG nor GCP Billing Budgets automatically hard-blocks requests at `$5.00`; therefore, `$5.00/month` operates as a **monitoring/alert threshold (50% = `$2.50`, 80% = `$4.00`, 100% = `$5.00`)** paired with **application-level safeguards** (`2 GB` video / `20 MB` auxiliary per-file upload caps in `/api/video/upload-url`, plus `7/9/10 GB` bucket warnings in `/api/video/storage-usage`).
