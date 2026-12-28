# ANJALKARAN ACADEMY 2.0 — CLOUD STAGING COST ESTIMATE, TRILINGUAL A-EP001 AUDIT & OWNER APPROVAL GATE

**Date:** 2026-12-19  
**Branch:** `academy-v2`  
**Recoverable Baseline Tag:** `r2-pilot-baseline-71b36b29`  
**Authenticated Firebase Account:** `shanmugasundaram.tsm@gmail.com`  
**Production Isolation:** `quizwiz-be479` (MCQ Generator) & `master` branch remain **completely untouched**.

---

## 1. Firebase Cloud Staging Project Availability & Cost Estimate

### Project Availability Check (`npx firebase projects:list`)
- Verified 9 existing projects under `shanmugasundaram.tsm@gmail.com`.
- **`anjalkaran-staging` does not exist yet** and has **not** been created (awaiting explicit owner approval below).

### Staging Resource Scope (`anjalkaran-staging`, region `asia-south1` / Mumbai)
- Isolated **Firebase Authentication** (Email/Password + Google OAuth, synthetic staging accounts only).
- Isolated **Cloud Firestore** (dedicated staging database + `firestore.rules` + `firestore.indexes.json`).
- Isolated **Firebase Storage** (dedicated staging bucket for educational PDFs/thumbnails + `storage.rules`).
- Isolated **Firebase App Hosting** (Next.js 15 SSR + API routes for `/api/video/*`, `/api/exam/*`, `/api/razorpay/*`, private staging access gate + `X-Robots-Tag: noindex, nofollow`).
- Isolated **Google Cloud Secret Manager** for `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `RAZORPAY_KEY_ID` (`rzp_test_*`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.

### Current Official Provider Pricing & Estimated Monthly Staging Cost

> **Plan Requirement:** Firebase App Hosting and Google Cloud Secret Manager require the **Blaze (pay-as-you-go)** plan on `anjalkaran-staging`. Free tier allowances still apply on Blaze.

| Service | Free Allowance (Monthly) | Expected Staging Usage (2–5 Testers) | Estimated Monthly Cost |
| :--- | :--- | :--- | :--- |
| **Cloudflare R2 Standard Storage** | `10 GB` (decimal) storage, `1M` Class A ops, `10M` Class B ops, `$0` egress | `0.1949 GB` decimal (`0.1815 GiB` binary) for trilingual `A-EP001`, `< 10K` ops | **`$0.00`** |
| **Firebase Authentication** | `50,000` MAUs (Email/Google) | `12` synthetic test accounts | **`$0.00`** |
| **Cloud Firestore** | `50K` reads/day, `20K` writes/day, `1 GiB` storage | `< 5K` reads/day, `< 10 MB` storage | **`$0.00`** |
| **Firebase Storage** | `5 GB` stored, `1 GB/day` download | `12` PDFs + `9` thumbnails (`< 50 MB`) | **`$0.00`** |
| **Firebase App Hosting (Cloud Run + Cloud Build)** | `2M` Cloud Run requests, `180K` vCPU-sec, `360K` GiB-sec, `2,500` build-min | Low staging traffic, `minInstances: 0` (scale-to-zero when idle), 5–10 deploys/mo | **`$0.00 – $3.00`** |
| **Google Cloud Secret Manager** | `6` active secret versions free, `10K` accesses/mo free | `8` secret versions (`2` above free tier @ `$0.06/version/mo`) | **`$0.12`** |
| **Razorpay Test Mode** | Unlimited test transactions | Test-mode only (`rzp_test_*`) | **`$0.00`** |
| **TOTAL ESTIMATED STAGING COST** | — | — | **`~$0.12 – $3.50 / month`** (well within `$6–$12/mo` planning budget) |

### Budget Alerts & Important Disclaimer
- Upon approval, configure Google Cloud Billing budget alerts at **`$5`**, **`$10`**, and **`$20`** (email notifications to owner).
- **Important:** Budget alerts and application-level R2 storage warnings (`7 GB`, `9 GB`, `10 GB` decimal) provide operational visibility only and **do NOT constitute a hard spending cap or automatic shutoff**.

---

## 2. Independent Trilingual `A-EP001` Media & Asset Verification

Inspected directly under `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\A-EP001\`:
- **Manifest:** `metadata/A_EP001_WEBSITE_MODULE.json`
- **Publication Status Preserved:** `PENDING_FINAL_OWNER_PUBLICATION_APPROVAL` (strictly `DRAFT`)
- **Companion Assets Verified:** `12` educational PDFs, `3` SRT subtitle files (`EN`, `HI`, `TA`), `9` thumbnails, `60` distinct questions (`180` language entries, `0` placeholders).

| Language | File Name | Size (Decimal MB / Binary MiB) | Duration | Codecs / Fast-Start | SHA-256 | R2 Status |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **English** | `ANJALKARAN_A_EP001_MASTERCLASS_EN.mp4` | `68.55 MB` / `65.38 MiB` | `1820.02s` | H.264 `1920×1080@30`, AAC `48kHz`, `moov=true` | `b15c779d…2ade1ccc5e` | Ready — awaiting upload approval |
| **Hindi** | `ANJALKARAN_A_EP001_MASTERCLASS_HI.mp4` | `63.73 MB` / `60.78 MiB` | `1726.47s` | H.264 `1920×1080@30`, AAC `48kHz`, `moov=true` | `8e71de91…4d39832a2e` | Ready — awaiting upload approval |
| **Tamil** | `ANJALKARAN_A_EP001_MASTERCLASS_TA.mp4` | `62.57 MB` / `59.68 MiB` | `1620.98s` | H.264 `1920×1080@30`, AAC `48kHz`, `moov=true` | `b2eff8ea…1af67d83f40ce` | **Already uploaded** (`staging-pilot/a-ep001-ta.mp4`) — will reuse (zero duplicate upload) |
| **TOTAL (3 files)** | — | **`0.1949 GB` decimal / `0.1815 GiB` binary** | — | All `fastStart=true` | Verified | **`1.95%` of 10 GB R2 free tier (`$0.00/mo`)** |

---

## 3. Additional Video Security Hardening Verification (`10/10 PASS`)

Evidence: `docs/academy-v2/113_R2_SECURITY_HARDENING_EVIDENCE.json`

All 10 Section 7 security controls have been implemented in `src/app/api/video/playback-token/route.ts` and `src/lib/video/r2-client.ts` and verified against live Cloudflare R2 + local staging API:
1. Arbitrary R2 object-key signing without `lessonId`: **DENIED (`HTTP 403 ARBITRARY_OBJECT_KEY_DENIED`)**
2. Unregistered R2 object key on a valid `lessonId`: **DENIED (`HTTP 403 ARBITRARY_OBJECT_KEY_DENIED`)**
3. Path traversal object key (`../`): **REJECTED (`HTTP 400 INVALID_ASSET_KEY`)**
4. Client-side `accessTier: 'free'` downgrade attack on a premium lesson: **BLOCKED (`HTTP 403 SUBSCRIPTION_REQUIRED`)**
5. Unpublished `DRAFT` lesson requested by Premium user: **DENIED (`HTTP 403 LESSON_UNPUBLISHED`)**
6. Live Cloudflare R2 signed URL expiry (`2s` TTL): **`HTTP 200` before expiry → `HTTP 403` after expiry**
7. Revoked device session on playback URL renewal: **DENIED (`HTTP 403 DEVICE_REVOKED`)**
8. Concurrent 4-device registration race: **Atomic 2-device cap enforced (`2` allowed, `2` blocked `DEVICE_LIMIT_EXCEEDED`)**
9. Subscription/account revocation before renewal: **DENIED (`HTTP 403 ACCOUNT_REVOKED`)**
10. Per-user sliding-window rate limiting: **`HTTP 429 RATE_LIMITED` with `Retry-After` header**

> **Security Limitation Disclosure:** A previously issued short-lived signed URL (`600s` TTL) remains usable until its expiry timestamp even if subscription or device is revoked mid-window; renewal is strictly denied. Signed URLs + server entitlement + watermark reduce unauthorized link sharing but do not claim complete download or screen-recording prevention.

---

## 4. Secure Razorpay Test-Mode Setup Guide

To configure Razorpay **TEST-MODE** credentials locally without exposing secrets to chat, terminal, or Git:
1. Open PowerShell in `c:\Users\shanm\Downloads\Anjalkaran`.
2. Run: `.\scripts\configure-razorpay-test-local.ps1`
3. Enter your Razorpay **Test Mode** `rzp_test_*` Key ID, hidden Key Secret, and staging Webhook Secret (the script strictly rejects `rzp_live_*` keys and writes only to gitignored `.env.razorpay-test.local`).
4. Existing live ₹99 and ₹199 Pro plans remain untouched.

---

## 5. Explicit Owner Approval Gate

Please reply with your confirmation on these 3 items so we can execute the live cloud staging deployment immediately:
1. **Create & deploy `anjalkaran-staging` on Firebase (Blaze plan, est. `$0.12–$3.50/mo`, alerts at `$5/$10/$20`)?** (Yes / No)
2. **Upload `A-EP001` English (`68.55 MB`) and Hindi (`63.73 MB`) masterclasses to private `anjalkaran-videos-staging` (reusing existing Tamil object, keeping `A-EP001` strictly `DRAFT`)?** (Yes / No)
3. **Have you saved Razorpay test-mode credentials via `.\scripts\configure-razorpay-test-local.ps1` (or should we proceed with cloud staging + R2 first and wire Razorpay test keys right after)?**
