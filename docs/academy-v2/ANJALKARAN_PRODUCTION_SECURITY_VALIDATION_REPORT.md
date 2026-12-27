# ANJALKARAN — PRODUCTION SECURITY VALIDATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Release Commit:** `e526382a650add0487b6158af455f4acde436caf`

---

## 1. Security Suites Executed on Final Candidate

| Suite | Command | Result |
|---|---|---|
| Stage B1 Security Emulator | `node scripts/verify-stage-b1-security-emulator.mjs` | **41/41 PASS** |
| Stage E Expanded Security | `node scripts/verify-stage-e-security-expanded.mjs` | **20/20 PASS** |
| Pilot Access Security Matrix | `npx tsx scripts/verify-pilot-access-security.ts` | **11/11 PASS** |
| Production R2 Security & Isolation | `npx tsx scripts/verify-prod-r2.mjs` | **9/9 PASS** |
| Live Unauth Pilot & Video API Checks | `GET /api/cutover/pilot-status`, `POST /api/video/playback-token` | **HTTP 401 / HTTP 401** |

---

## 2. Runtime Secret Manager & Least-Privilege IAM

- All 6 `R2_*` secrets bound in `apphosting.yaml` with `availability: [RUNTIME]`.
- `roles/secretmanager.secretAccessor` granted individually on only those 6 secrets to `firebase-app-hosting-compute@quizwiz-be479.iam.gserviceaccount.com` + App Hosting backend agent via `firebase apphosting:secrets:grantaccess`.
- Zero `NEXT_PUBLIC_*` secret exposure, zero plaintext `.env.r2.prod.local` on disk.
