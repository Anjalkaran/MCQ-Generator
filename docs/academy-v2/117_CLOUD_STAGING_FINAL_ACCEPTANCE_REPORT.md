# ANJALKARAN ACADEMY 2.0 — PRIVATE CLOUD STAGING & TRILINGUAL R2 FINAL ACCEPTANCE REPORT

**Date:** 2026-12-19  
**Branch:** `academy-v2` (Production `master` & `quizwiz-be479` untouched)  
**Recoverable Baseline Tag:** `r2-pilot-baseline-71b36b29`  
**Firebase Staging Project ID:** `anjalkaran-staging` (`Anjalkaran Academy Staging`, region `asia-south1`)  
**Actual Private Staging URL:** **`https://anjalkaran-staging.web.app`**  
**Cloud Run Service:** `anjalkaran-staging-web` (`revision: anjalkaran-staging-web-00001-5nh`, `asia-south1`, `min-instances=0`, `max-instances=2`, `2Gi` RAM)  
**Real `A-EP001` Status:** Preserved strictly as **`DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`)**  
**Secrets & Signed URLs:** Strictly redacted from all Git commits, logs, JSON evidence, screenshots, and reports.

---

## 1. Executive Acceptance Matrix

| Area | Status | Evidence |
| :--- | :--- | :--- |
| **Isolated Firebase Cloud Staging (`anjalkaran-staging`)** | **PASS — CLOUD STAGING** | Live at `https://anjalkaran-staging.web.app` (Auth + Firestore + Rules + Indexes + Secret Manager + Cloud Run + Hosting) |
| **Private Access Gate & No-Index Enforcement** | **PASS — CLOUD STAGING** | Unauthenticated visitor blocked (`HTTP 401`), `X-Robots-Tag: noindex, nofollow, noarchive` verified |
| **Trilingual `A-EP001` R2 Upload (`EN`, `HI`, `TA` reuse + 3 VTTs)** | **PASS — LIVE R2** | `docs/academy-v2/115_R2_TRILINGUAL_UPLOAD_EVIDENCE.json` (`0.195 GB` decimal / `0.1816 GiB` binary across 6 objects) |
| **Cloud Staging Trilingual Playback, Language Switching & Entitlements** | **PASS — CLOUD STAGING (10/10)** | `docs/academy-v2/116_CLOUD_STAGING_ACCEPTANCE_EVIDENCE.json` |
| **Additional R2 Video Security Hardening (Expiry, Arbitrary Key, Race, Rate Limit)** | **PASS — LIVE R2 (10/10)** | `docs/academy-v2/113_R2_SECURITY_HARDENING_EVIDENCE.json` |
| **Mobile (`360×800`) & Desktop (`1366×768`) Visual Evidence** | **PASS — CLOUD STAGING (4/4)** | `docs/academy-v2/cloud-staging/screenshots/` |
| **Billing Budget Alerts (`$5 / $10 / $20` eq.)** | **PASS — CLOUD STAGING** | Budget ID `6574c9cb-fe5d-4d35-9000-e7cec249d3fb` (`1700 INR` with 25% / 50% / 100% thresholds) |
| **Razorpay Live Test-Mode Checkout & Webhook** | **PENDING OWNER CREDENTIALS** | Local HMAC/sandbox PASS (`PASS — LOCAL`); live `rzp_test_*` keys not yet provisioned. Live ₹99/₹199 Pro plans untouched. |
| **`A-EP001` Public Academic Publication** | **PENDING OWNER APPROVAL** | Strictly held in `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`) |

---

## 2. Secure Owner Access Instructions

All staging credentials (HTTP Basic Auth + synthetic test accounts) were generated automatically and saved **only** to your local gitignored file:
- **File:** `.staging-cloud-access.local` (in `c:\Users\shanm\Downloads\Anjalkaran\.staging-cloud-access.local`)
- **Private URL:** `https://anjalkaran-staging.web.app`
- **Step 1 (Browser Gate):** Enter `STAGING_BASIC_AUTH_USER` (`anjalkaran-qa`) and `STAGING_BASIC_AUTH_PASS` from `.staging-cloud-access.local`.
- **Step 2 (App Login):** Sign in at `https://anjalkaran-staging.web.app/auth/login` using any of the 7 synthetic accounts seeded in `anjalkaran-staging` with `STAGING_TEST_ACCOUNT_PASS`:
  - **Administrator:** `admin@anjalkaran.in`
  - **Free Student:** `mts.free@staging.anjalkaran.local`
  - **Pro — Test Series Student:** `mts.pro@staging.anjalkaran.local`
  - **Premium — Video + Test Series Student:** `premium.video@staging.anjalkaran.local`
  - **Expired Subscriber:** `expired.user@staging.anjalkaran.local`
  - **Tamil Premium Student:** `tamil.student@staging.anjalkaran.local`
  - **Hindi Premium Student:** `hindi.student@staging.anjalkaran.local`

---

## 3. Trilingual `A-EP001` Cloud Staging & R2 Integration

- **Cloudflare R2 Bucket (`anjalkaran-videos-staging`, APAC, Standard Storage, Private):**
  - **English:** `staging-pilot/a-ep001-en.mp4` (`68.55 MB` decimal / `65.38 MiB` binary, `1820s`, `Range=206` verified)
  - **Hindi:** `staging-pilot/a-ep001-hi.mp4` (`63.73 MB` decimal / `60.78 MiB` binary, `1726s`, `Range=206` verified)
  - **Tamil:** `staging-pilot/a-ep001-ta.mp4` (`62.57 MB` decimal / `59.68 MiB` binary, `1621s` — **existing pilot object verified & reused**, zero duplicate upload)
  - **WebVTT Subtitles:** `a-ep001-en.vtt`, `a-ep001-hi.vtt`, `a-ep001-ta.vtt` uploaded & verified.
  - **CORS:** `https://anjalkaran-staging.web.app` already whitelisted in owner's R2 CORS policy (confirmed by 5 real browser `HTTP 206 Partial Content` Range responses during live cloud playback).
- **Cloud Firestore (`anjalkaran-staging`, `asia-south1`):**
  - Real `A-EP001` record (`lessons/lesson-a-ep001-draft`): strictly `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`), verified inaccessible to students (`HTTP 403 LESSON_UNPUBLISHED`).
  - Separate authorized staging playback lesson (`lessons/lesson-r2-trilingual-staging`, `STG-R2-TRILINGUAL`): `PUBLISHED`, linked to all 3 live R2 videos + 3 WebVTT subtitles + 3 independent per-language chapter lists (`CH01`–`CH10`).
  - **Question Bank:** `60` distinct academic questions (`180` trilingual entries, `0` placeholders, `MODEL_QUESTION` provenance preserved) seeded in `DRAFT`.
  - **Study Materials:** `12` `A-EP001` PDF metadata records seeded in `DRAFT`.

---

## 4. Live Cloud Staging Acceptance Results (`10/10 PASS — CLOUD STAGING`)

Verified directly against **`https://anjalkaran-staging.web.app`** (`docs/academy-v2/116_CLOUD_STAGING_ACCEPTANCE_EVIDENCE.json`):
1. Unauthenticated public visitor blocked: **`HTTP 401`** + `X-Robots-Tag: noindex, nofollow, noarchive`
2. Authorized staging tester homepage: **`HTTP 200`** + `noindex` (cold-start TTFB from `min-instances=0`: `5839ms`)
3. Free student denied R2 video: **`HTTP 403 SUBSCRIPTION_REQUIRED`**
4. `Pro — Test Series` student denied R2 video: **`HTTP 403 PREMIUM_VIDEO_REQUIRED`**
5. Expired subscriber denied R2 video: **`HTTP 403 SUBSCRIPTION_EXPIRED`**
6. Real `A-EP001` `DRAFT` lesson denied even to Premium subscriber: **`HTTP 403 LESSON_UNPUBLISHED`**
7. Arbitrary R2 object-key signing prevented: **`HTTP 403 ARBITRARY_OBJECT_KEY_DENIED`**
8. Live R2 non-mock signed URLs issued for EN, HI, and TA: **`EN=200, HI=200, TA=200`**, `provider=cloudflare_r2`, `isStagingMock=false` (URLs redacted)
9. Mobile (`360×800`) real trilingual playback & language switching: **`TA=1621s` (seek + `1.5×` OK) → `EN=1820s` → `HI=1726s`**, **`5` real `HTTP 206` Range responses from R2**
10. 3rd device blocked on Cloud Staging: **`HTTP 403 DEVICE_LIMIT_EXCEEDED`**

### Visually Inspected Cloud Staging Screenshots
- Mobile Dashboard (`360×800`, Tamil): `docs/academy-v2/cloud-staging/screenshots/360x800/01_cloud_staging_mobile_dashboard.png`
- Mobile Learn by Topic (`360×800`, Tamil): `docs/academy-v2/cloud-staging/screenshots/360x800/02_cloud_staging_mobile_learn.png`
- Mobile Trilingual R2 Player (`360×800`, Hindi live stream): `docs/academy-v2/cloud-staging/screenshots/360x800/03_cloud_staging_mobile_r2_trilingual.png`
- Desktop Trilingual R2 Player (`1366×768`, Hindi live stream): `docs/academy-v2/cloud-staging/screenshots/1366x768/04_cloud_staging_desktop_r2_trilingual.png`

---

## 5. Actual Resource Usage, Updated Monthly Cost Estimate & Budget Alerts

- **Cloudflare R2 Storage Used:** `0.195 GB` decimal (`0.1816 GiB` binary) across 6 objects = **`1.95%`** of 10 GB free allowance → **`$0.00 / month`** (zero egress fees; no Stream or Workers Paid).
- **Google Cloud Secret Manager:** `6` active secret versions (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `STAGING_BASIC_AUTH_PASS`) = exactly within the **6 free active secret versions/month** → **`$0.00 / month`**.
- **Cloud Run (`asia-south1`, `min-instances=0`, `max-instances=2`):** Scales to zero when idle; expected low-traffic staging cost **`$0.00 – $3.00 / month`**.
- **Firebase Auth / Firestore / Hosting:** Well within free tier allowances → **`$0.00 / month`**.
- **Updated Estimated Monthly Staging Total:** **`$0.00 – $3.00 / month`** *(preliminary estimate, not a guaranteed billing cap)*.
- **Budget Alerts Configured:** Billing account `01AD0D-46AECD-595194` (INR), Budget ID `6574c9cb-fe5d-4d35-9000-e7cec249d3fb`, amount `1700 INR` (~`$20`), alert thresholds at **25% (`₹425` / ~`$5`)**, **50% (`₹850` / ~`$10`)**, and **100% (`₹1700` / ~`$20`)**.

---

## 6. Remaining Blockers & Owner Acceptance Gate

1. **Razorpay Test-Mode Integration (`PENDING OWNER CREDENTIALS`):**
   - Run `.\scripts\configure-razorpay-test-local.ps1` to save `rzp_test_*` keys locally, then we can push them into `anjalkaran-staging` Secret Manager and run live test-mode checkout + webhook verification.
   - Live ₹99 / ₹199 Pro plans remain untouched; Premium production pricing remains inactive.
2. **`A-EP001` Academic Publication (`PENDING OWNER APPROVAL`):**
   - Held strictly in `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`).
3. **Production Deployment (`HOLD`):**
   - No merge to `master`, no production Firebase changes, and no production deployment until explicit owner sign-off.
