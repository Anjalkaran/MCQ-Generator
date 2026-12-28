# ANJALKARAN — STAGE G INTERNAL PILOT RELEASE PACKAGE

**Date:** 27 December 2026
**Candidate Branch:** `stage-g/production-pilot`
**Stage F Baseline:** `c08e6065ca6ae8a83e2d68b9696324f2052fd45e`
**Current Production (`master` / live):** `308a9ffc` + `hotfix/book-interest-mobile` (`36725aa3`)
**Deployment Status:** **NOT DEPLOYED — AWAITING OWNER R2 CREDENTIALS, PILOT EMAIL CONFIRMATION & RELEASE APPROVAL**

---

## 1. File-Level Release Diff Summary (`308a9ffc..stage-g/production-pilot`)

- **Total Diff vs `master` (`308a9ffc`):** `855` files changed (`+528,243` / `-7,759` lines) — full Stage A–G consolidated Academy 2.0 platform, Reasoning V2, trilingual syllabus MCQs, R2 video classroom, Book Interest mobile hotfix (`36725aa3`), commercial readiness (gated off), SEO routes, and pilot gate.
- **Pilot Gate (`src/lib/cutover/pilot-gate.ts`):**
  - `academyV2PublicEnabled: false` (public students stay on existing production experience)
  - `pilotAllowlistEmails: []` (empty until owner confirms exact pilot account email)
  - `r2ProdBucketReady: true` (verified 9/9 via `npx tsx scripts/verify-prod-r2.mjs`; `anjalkaran-videos-prod` `location=WEUR`, `0 B` post-cleanup)
  - All commercial activation flags: **DISABLED**

---

## 2. Production Environment & Secret Manager References (`quizwiz-be479`)

Current `apphosting.yaml` bindings (existing):
- `GEMINI_API_KEY` (Secret Manager)
- `RAZORPAY_KEY_SECRET` (Secret Manager)
- `RAZORPAY_WEBHOOK_SECRET` (Secret Manager)
- `RAZORPAY_KEY_ID` / `NEXT_PUBLIC_RAZORPAY_KEY_ID` (`rzp_live_TvxRgh226kOcC9`)

Server-only R2 Secret Manager bindings to add to `apphosting.yaml` **only when pilot deployment is approved** (never exposed via `NEXT_PUBLIC_*`):
- `R2_ACCOUNT_ID` (Secret Manager)
- `R2_ACCESS_KEY_ID` (Secret Manager)
- `R2_SECRET_ACCESS_KEY` (Secret Manager)
- `R2_BUCKET_NAME` (Secret Manager -> `anjalkaran-videos-prod`)
- `R2_ENDPOINT` (Secret Manager)
- `R2_SIGNED_URL_TTL_SECONDS` (Secret Manager -> `600`)

---

## 3. Deployment & Rollback Procedure

- **Pre-Deployment Gate:**
  1. `npx tsx scripts/verify-prod-r2.mjs` -> **9/9 PASS** (`r2ProdBucketReady: true`, completed `2026-12-27`).
  2. Owner confirms exact pilot account email(s) for `pilotAllowlistEmails`.
  3. Owner approves the exact pilot commit SHA and `apphosting.yaml` secret bindings.
  4. Tag pre-pilot production state: `git tag prod-pre-pilot-20261227 <current-prod-sha>`.
- **Deployment:** Deploy `stage-g/production-pilot` to `anjalkaran-new` (`quizwiz-be479`, `us-east4`) with `academyV2PublicEnabled: false`.
- **Instant Rollback:**
  1. **Feature-Flag Rollback:** Set `pilotAllowlistEmails: []` / `academyV2PublicEnabled: false`.
  2. **App Hosting Rollback:** Roll back `anjalkaran-new` backend to the immediately preceding `36725aa3` rollout revision in Firebase App Hosting.

---

## 4. Verification Baselines Included

- **Build & Static Analysis:** `tsc --noEmit` (`0`), `npm run lint` (`0` errors), `npm run build` (`0`).
- **Unit & Regression:** `36/36 PASS` + `scripts/test-r2-unit.ts` (`PASS`).
- **Security Emulator:** `61/61 PASS` (`41/41` B1 + `20/20` E expanded).
- **Commercial & Migration:** Stage D commercial checks (`ALL PASS`) + Stage C migration rehearsal (`9/9 + idempotency + prod guard PASS`).
- **Live Production HTTP:** `/` (`200`), `/book-request` (`200`), `/robots.txt` (`200`).
- **Authenticated 14-Step Student Journey UAT:** Staging-verified (`web:v33`); production internal pilot UAT pending R2 credentials + pilot email + deployment approval.
