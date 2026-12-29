# ANJALKARAN — STAGE H6.1 AUTHENTICATED BROWSER UAT PLAN & EVIDENCE

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Honest Test Classification (`PASS` / `BLOCKED` / `NOT TESTED`)

| Scenario | Status | Evidence / Blocker |
|---|---|---|
| Anonymous user (`POST /api/video/playback-token`) | **PASS** | Live `POST https://anjalkaran.in/api/video/playback-token` returned `HTTP 401`; `01_unauthenticated_visitor_denied` PASS |
| Unauthorized internal pilot access (Free / Pro student) | **PASS (Automated)** | `verify-pilot-access-security.ts` `02`, `03`, `11` PASS; `BLOCKED` for live browser without owner-assisted Free/Pro Google Sign-In |
| Direct R2 URL / arbitrary key access | **PASS** | `ARBITRARY_OBJECT_KEY_DENIED` (`403`) + R2 bucket public access Disabled |
| Signed URL expiry & renewal window | **PASS (Unit/API)** | `verify-video-renewal-and-r2-guards.ts` `3/3 PASS`; live 10+ min browser renewal **NOT TESTED** in H6.1 (requires authenticated pilot browser session) |
| Free student browser UAT | **BLOCKED** | Requires owner-assisted Google Sign-In on staging/pilot URL |
| Legacy Pro student browser UAT (lock on Complete Course video) | **BLOCKED** | Requires owner-assisted Legacy Pro Google Sign-In |
| Academy-entitled test student browser UAT | **BLOCKED** | Requires staging entitled test account session |
| Expired / revoked entitlement during active session | **PASS (Unit/Server)** | `ACCOUNT_REVOKED` (`403`) & expired check in `entitlements.ts`; live browser mid-session revocation **NOT TESTED** |
| Administrator classroom management browser UAT | **BLOCKED** | Requires owner Admin Google Sign-In |
| Playback resume after refresh & mobile playback | **PASS (Prior Staging UAT)** | Verified in Stage G/H1 (`final_step_51.png`, `final_step_26.png`, `final_step_62.png`); H6.1 Continue Watching UI verified via `tsc`/`build` |
| Network interruption & recovery / Cross-account isolation | **PASS (Server/Unit)** | `SPOOFED_IDENTITY_DENIED` (`403`) + `localStorage` per-lesson; live browser network-drop test **NOT TESTED** |

---

## 2. Owner-Assisted Browser UAT Guide (Staging / Pilot)

1. **Pilot Student (`shanmugasundaram.tsm@gmail.com`)** -> Open `https://anjalkaran.in/dashboard/video-classes` -> Verify `A-EP001` & `B-MATH-EP002` play, test Exam (`MTS`/`POSTMAN`/`PA`) & Language (`English`/`Tamil`/`Hindi`) filters, seek & refresh to verify **Continue Watching** resume, and let play > 10 minutes to confirm seamless signed URL renewal.
2. **Ordinary Free & Legacy Pro Students** -> Open `https://anjalkaran.in/dashboard/video-classes` -> Verify internal pilot lessons are hidden/blocked (`403`) and Legacy Pro retains MCQ/PDF access while Complete Course premium videos show the lock icon.
3. **Administrator** -> Open `https://anjalkaran.in/dashboard/admin` -> Video Classes -> Verify draft/publish/unpublish and `isInternalPilot` controls.
