# ANJALKARAN — STAGE G FINAL ACCEPTANCE CHECKLIST

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Live Pilot Revision:** `anjalkaran-new-build-2026-12-27-007` (`160f5871`)
**Status:** **READY FOR STAGE G FINAL OWNER ACCEPTANCE GATE**

| # | Gate / Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Pilot account `shanmugasundaram.tsm@gmail.com` in Firebase Auth | **PASS** | `uid: VFsotf3ZHah9hpat1tIbODFGe9b2` |
| 2 | Production R2 bucket `anjalkaran-videos-prod` (`WEUR`, Private) | **PASS** | `9/9` checks PASS (`verify-prod-r2.mjs`) |
| 3 | Complete SHA-256 verification of all 7 uploaded objects | **PASS** | `7/7` exact SHA-256 match (`verify-prod-r2-integrity.ts`) |
| 4 | Content-integrity duplicate prevention (`ETag` MD5 + length) | **PASS** | `scripts/upload-prod-pilot-lessons.mjs` |
| 5 | Runtime Secret Manager bindings & least-privilege IAM | **PASS** | `6/6` `R2_*` secrets (`RUNTIME` only) |
| 6 | Server-side pilot enforcement (`academyV2PublicEnabled: false`) | **PASS** | `11/11` (`verify-pilot-access-security.ts`) + isolated incognito check |
| 7 | Firestore & Storage security emulator suites | **PASS** | `41/41` B1 + `20/20` E expanded |
| 8 | Live browser playback UAT (`A-EP001` & `B-MATH-EP002`) | **PASS** | `206` Range, `360p` switch, Tamil `<track>`, speed, seek, `0px` mobile overflow |
| 9 | 8-viewport responsive & Book Interest regression | **PASS** | `16/16` viewports (`320`–`1366px`) PASS |
| 10 | GCP `$5.00 USD` (`425 INR`) monitoring budget & R2 safeguards | **PASS** | `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f`, `0.0696 GB / 10 GB` |
| 11 | Public Academy & Commercial Services disabled | **VERIFIED** | `academyV2PublicEnabled: false`, all 10 commercial services **INACTIVE** |
