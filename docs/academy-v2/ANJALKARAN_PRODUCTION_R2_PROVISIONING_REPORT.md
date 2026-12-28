# ANJALKARAN — PRODUCTION R2 PROVISIONING & SECURITY REPORT

**Approved Budget:** **`$5.00 USD / month`** (~`₹425 / month`, monitoring threshold + app-level guards).  
**Provisioning Status:** **`BLOCKED_BY_EXTERNAL_CREDENTIAL`** (Cloudflare account-level R2 Admin token not available locally; `anjalkaran-videos-prod` must be created in the owner's Cloudflare Dashboard).

---

## 1. Exact Provisioning Gap & Owner Steps (1-Minute Setup)
- **Why Not Created Automatically:** Existing local/staging R2 credentials are scoped exclusively to `anjalkaran-videos-staging` (no Cloudflare account-level R2 bucket-creation API token exists in this workspace, and `quizwiz-be479` Secret Manager currently holds only `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and GitHub tokens).
- **Owner Action Required in Cloudflare Dashboard:**
  1. Create private bucket **`anjalkaran-videos-prod`** (APAC, Standard Storage, Public Development URL **disabled**).
  2. Set CORS policy allowing `GET`, `HEAD`, `PUT` from `https://anjalkaran.in` and `https://www.anjalkaran.in` (`Range` header allowed).
  3. Create bucket-scoped API token (`Anjalkaran-R2-Prod`, Object Read & Write, `anjalkaran-videos-prod` only).
  4. Store `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME=anjalkaran-videos-prod`, `R2_ENDPOINT` in `quizwiz-be479` Secret Manager (restricted to App Hosting runtime service account).
  5. Enable `billingbudgets.googleapis.com` on `quizwiz-be479` (billing account `013DB9-AD8444-6AECAB`) and set `$5.00/month` budget alerts at `50%` (`$2.50`), `80%` (`$4.00`), and `100%` (`$5.00`).

## 2. Application-Level Safeguards Implemented (Stage F2)
- Added per-file upload size enforcement in `src/app/api/video/upload-url/route.ts` (`2 GB` max for video, `20 MB` max for thumbnails/subtitles, returning `400 UPLOAD_SIZE_LIMIT_EXCEEDED`).
- Preserved `7 / 9 / 10 GB` R2 bucket threshold monitoring in `/api/video/storage-usage`, short-lived signed URLs (`600s` TTL), `DRAFT` enforcement (`403 LESSON_UNPUBLISHED`), and two-device playback lock.
