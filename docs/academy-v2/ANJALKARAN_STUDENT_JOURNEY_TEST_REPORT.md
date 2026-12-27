# ANJALKARAN — STUDENT JOURNEY TEST REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Status:** `STAGING_VERIFIED_PENDING_PROD_INTERNAL_PILOT`

---

## 1. 14-Step Academy Student Journey Status

| Step | Journey Stage | Staging / Unit Evidence | Production Pilot Status |
|---|---|---|---|
| 1 | Login | Verified on staging (`web:v16`, `web:v33`) & production | `READY_FOR_PILOT` |
| 2 | Student dashboard | `12/12` mobile/desktop QA PASS (`web:v16`) | `READY_FOR_PILOT` |
| 3 | Examination selection | `MTS`, `POSTMAN`, `PA`, `IP` (held) verified | `READY_FOR_PILOT` |
| 4 | Course selection | 7 Test Batch + 7 Complete Course (held) (`37-verify-pricing-and-entitlements.ts` `8/8 PASS`) | `READY_FOR_PILOT` |
| 5 | Language selection | `EN`, `TA`, `HI` UI + English fallback (`17/17` topic availability regression PASS) | `READY_FOR_PILOT` |
| 6 | Subject selection | `/dashboard/syllabus` (`22.9 KB`, `374 ms` warm on staging `web:v22`) | `READY_FOR_PILOT` |
| 7 | Chapter selection | Topic modal availability (`17/17 PASS`) | `READY_FOR_PILOT` |
| 8 | Video classroom | Staging R2 signed playback + HTTP 206 (`web:v25`) | `BLOCKED_ON_PROD_R2` |
| 9 | Lesson completion | `video-classroom-player.tsx` progress persistence | `BLOCKED_ON_PROD_R2` |
| 10 | Chapter-wise practice MCQs | `3,637` unique `syllabusMCQs` verified on staging | `READY_FOR_PILOT` |
| 11 | Mock examination | `6,096` `liveTestBank`, `8/8` formal exam security PASS | `READY_FOR_PILOT` |
| 12 | Results and explanations | Verified on staging (`web:v16`, `web:v17`) | `READY_FOR_PILOT` |
| 13 | Progress tracking | Verified on staging (`web:v16`, `web:v20`) | `READY_FOR_PILOT` |
| 14 | Resume learning | Verified on staging (`web:v16`) | `READY_FOR_PILOT` |

---

## 2. Responsive Viewport Coverage

- Production `hotfix/book-interest-mobile` (`36725aa3`): **8/8 viewports (`320px`–`1920px`, `0px` horizontal overflow)** verified.
- Staging `web:v33` Academy UI: **32/32 responsive & SEO checks PASS**.
- Production internal pilot 14-step live UAT will execute immediately after owner provisions `anjalkaran-videos-prod` and approves the pilot allowlist deployment.
