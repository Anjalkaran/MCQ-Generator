# ANJALKARAN ACADEMY 2.0 — CLOUDFLARE R2 LIVE CONNECTION & ONE-VIDEO PILOT ACCEPTANCE REPORT

**Date:** 2026-12-19  
**Branch:** `academy-v2` (Production `master` & `quizwiz-be479` untouched)  
**Real `A-EP001` Status:** Preserved strictly as `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`)  
**Secrets & Signed URLs:** Strictly redacted across all logs, JSON evidence, screenshots, and reports.

---

## 1. Executive Summary

| Verification Area | Status | Evidence |
| :--- | :--- | :--- |
| **Cloudflare R2 Live Connection & Pilot Upload** | **PASS — LIVE R2 (10/10)** | `docs/academy-v2/110_R2_LIVE_TEST_EVIDENCE.json` |
| **Live Browser Playback, Seeking, Range & Security** | **PASS — LIVE R2 (9/9)** | `docs/academy-v2/111_R2_PLAYBACK_ACCEPTANCE_EVIDENCE.json` |
| **Mobile (360×800) & Desktop (1366×768) Visual Verification** | **PASS — LIVE R2 (2/2)** | `docs/academy-v2/r2-pilot/screenshots/` |
| **Firebase Cloud Staging (`anjalkaran-staging`)** | **BLOCKED — PENDING OWNER APPROVAL** | Awaiting explicit owner confirmation to create isolated cloud project |
| **Razorpay Test-Mode Cloud Keys** | **BLOCKED — PENDING OWNER CREDENTIALS** | Local HMAC webhook & sandbox PASS; live test-mode `rzp_test_*` keys not yet provisioned |

---

## 2. Credential & CORS Configuration Status

- **Local Credential Storage:** Stored securely in gitignored `.env.r2.local` via masked PowerShell prompt (`scripts/configure-r2-local.ps1`). Zero secrets committed to Git or printed in terminal output.
- **Required Variables Verified Present (values redacted):**
  - `R2_ACCOUNT_ID`: Configured (redacted)
  - `R2_ACCESS_KEY_ID`: Configured (redacted)
  - `R2_SECRET_ACCESS_KEY`: Configured (redacted)
  - `R2_BUCKET_NAME`: `anjalkaran-videos-staging`
  - `R2_ENDPOINT`: Account-level S3 endpoint verified (no bucket name appended)
  - `R2_SIGNED_URL_TTL_SECONDS`: `600` (10-minute short-lived presigned GET URLs)
- **Bucket Privacy:** Public Development URL disabled; Custom Domains not configured; unsigned direct bucket access verified **DENIED (HTTP 400)**.
- **CORS Policy:** Minimum-privilege CORS policy applied by owner in Cloudflare Dashboard (no wildcard `*` origins; allows `http://localhost:9002` and planned `https://anjalkaran-staging.web.app` / `https://anjalkaran-staging.firebaseapp.com` with `GET`, `HEAD`, `PUT`, `Range`, `Content-Range`, `Accept-Ranges`, `Content-Length`, `ETag`).

---

## 3. Live R2 Connection & Pilot Upload Results (`10/10 PASS — LIVE R2`)

Source file verified via `ffprobe` prior to upload:
- **Source File:** `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\A-EP001\video\ANJALKARAN_A_EP001_MASTERCLASS_TA.mp4`
- **Format / Codecs:** MP4, H.264 (`1920×1080 @ 30fps`), AAC (`48 kHz`), `moov` fast-start = `true` (offset 32 bytes)
- **Actual Duration:** `1620.98s` (`27:00`)
- **Actual File Size:** `59.68 MB` (`62,574,866` bytes)
- **Pilot Object Key:** `staging-pilot/a-ep001-ta.mp4` (mapped to isolated test lesson `lesson-r2-pilot-ta`; real `A-EP001` untouched and `DRAFT`)

| # | Live R2 Test Step | Result | Detail |
| :-: | :--- | :--- | :--- |
| 1 | Account-level `R2_ENDPOINT` validation | **PASS — LIVE R2** | `bucket=anjalkaran-videos-staging`, `ttl=600s` |
| 2 | Authenticate & list bucket objects | **PASS — LIVE R2** | `HTTP 200` (`0 GB` before upload) |
| 3 | Upload temporary healthcheck object | **PASS — LIVE R2** | `HTTP 200` (`_staging_healthcheck/r2-probe-*.txt`) |
| 4 | Verify object metadata (`HEAD`) | **PASS — LIVE R2** | `HTTP 200`, `bytes=64`, ETag verified |
| 5 | Authorized signed `GET` retrieval | **PASS — LIVE R2** | `HTTP 200`, payload matched (signed URL redacted) |
| 6 | HTTP `Range: bytes=0-9` check | **PASS — LIVE R2** | `HTTP 206 Partial Content`, `Content-Range: bytes 0-9/64` |
| 7 | Unsigned direct bucket access denied | **PASS — LIVE R2** | `HTTP 400` (private bucket confirmed) |
| 8 | Delete only temporary test object | **PASS — LIVE R2** | `HTTP 204` |
| 9 | Presigned `PUT` upload of Tamil pilot MP4 | **PASS — LIVE R2** | `HTTP 200`, `staging-pilot/a-ep001-ta.mp4`, `59.68 MB` |
| 10 | Pilot MP4 HTTP Range seek (first 1 MB) | **PASS — LIVE R2** | `HEAD=200`, `Range=206`, `Content-Range: bytes 0-1048575/62574866` |

---

## 4. Real Browser Playback & Entitlement Acceptance (`9/9 PASS — LIVE R2`)

Executed in headless Chromium against `http://localhost:9002` with live Cloudflare R2 credentials (`isStagingMock: false`) and isolated staging Firebase emulators:

| # | Acceptance Check | Result | Verified Output |
| :-: | :--- | :--- | :--- |
| 1 | Free student denied R2 pilot video | **PASS — LIVE R2** | `HTTP 403` |
| 2 | `Pro — Test Series` student denied R2 pilot video | **PASS — LIVE R2** | `HTTP 403 PREMIUM_VIDEO_REQUIRED` |
| 3 | Expired subscriber denied R2 pilot video | **PASS — LIVE R2** | `HTTP 403 SUBSCRIPTION_EXPIRED` |
| 4 | Unpublished `DRAFT` lesson denied even to Premium student | **PASS — LIVE R2** | `HTTP 403 LESSON_UNPUBLISHED` |
| 5 | Short-lived signed URL issued & renewed (non-mock) | **PASS — LIVE R2** | `provider=cloudflare_r2`, `isStagingMock=false`, `renewed=true` |
| 6 | Mobile (`360×800`) HTML5 playback, seeking & 1.5× speed | **PASS — LIVE R2** | `1920×1080`, `duration=1620.98s`, CH07 seek `334s` → played to `335.39s` at `1.5×` → CH10 seek `1568s`, `readyState=4` |
| 7 | Browser received real HTTP `206` Range responses from R2 | **PASS — LIVE R2** | `totalR2Responses=4`, `range206Count=4` |
| 8 | Continue Watching progress persisted locally | **PASS — LIVE R2** | `seconds=340`, `progressPct=21%` |
| 9 | 3rd device blocked on live R2 pilot lesson (2-device cap) | **PASS — LIVE R2** | `HTTP 403 DEVICE_LIMIT_EXCEEDED` |

### Visual Evidence (Visually Inspected)
- **Mobile (`360×800`):** `docs/academy-v2/r2-pilot/screenshots/360x800/01_r2_live_mobile_playback.png` — Crisp 1080p Tamil masterclass frame at `5:40 / 27:00` (`BO: Administrative Control vs Accounting Relationship`) with opaque session watermark (`AA-BDFF-A5E8`), native HTML5 controls, speed/seek controls, and clean layout.
- **Desktop (`1366×768`):** `docs/academy-v2/r2-pilot/screenshots/1366x768/02_r2_live_desktop_playback.png` — Crisp 1080p frame at `2:15 / 27:00` (`Postal Services Board (PSB) — அமைப்பு`) with Tamil captions, watermark, and `Membership: Premium` sidebar indicator.

---

## 5. Current Storage Consumption, Cost Control & Cloudflare Terms

- **Current R2 Storage Used:** `0.058 GB` (`59.68 MB`) out of `10 GB` Standard Storage free allowance (`0.58%` used).
- **Estimated Current Monthly Cost:** **`$0.00 / month`** (Standard Storage free tier: `10 GB/mo`, `1M Class A ops`, `10M Class B ops`, **$0 egress fees**).
- **Optional Paid Services Purchased:** None (no Workers Paid, no Cloudflare Stream).
- **Application-Level Storage Warnings:** Configured in `src/lib/video/r2-client.ts` at **7 GB (ADVISORY)**, **9 GB (WARNING)**, and **10 GB (CRITICAL)**. *Note: Application-level warnings provide operational visibility only and do NOT act as a hard billing cap or guaranteed spending limit.*
- **Cloudflare Service Terms Verification:** Serving private MP4 video directly via presigned S3-compatible R2 object URLs (`r2.cloudflarestorage.com`) without routing through Cloudflare's free CDN proxy cache complies with Cloudflare's R2 Object Storage terms (R2 is designed for arbitrary object storage with zero egress fees; Cloudflare's former Section 2.8 non-HTML caching restriction applies to the free CDN proxy cache, not direct R2 object delivery). Protected playback via short-lived signed URLs + server-side entitlement + watermark reduces unauthorized sharing but does not claim to prevent screen recording or all forms of piracy.

---

## 6. Remaining Blockers & Owner Acceptance Gate

1. **Full Video Library Upload (HOLD):** Only 1 pilot video (`staging-pilot/a-ep001-ta.mp4`, `59.68 MB`) has been uploaded. Remaining `A-EP001` videos (`EN`, `HI`) and future episodes are held pending owner sign-off.
2. **Firebase Cloud Staging (`anjalkaran-staging`):** Firebase CLI is authenticated (`shanmugasundaram.tsm@gmail.com`), and `quizwiz-be479` (production) remains untouched. Creating `anjalkaran-staging` and deploying isolated Auth/Firestore/Storage/Hosting + Secret Manager awaits explicit owner approval.
3. **Razorpay Test-Mode Keys:** Provisioning `RAZORPAY_KEY_ID` (`rzp_test_*`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in staging Secret Manager awaits owner setup (existing live ₹99 / ₹199 Pro plans remain untouched).
4. **Production & Academic Release Gate:** No merge to `master`, no production deployment, and no public publication of `A-EP001` will occur without explicit owner sign-off.
