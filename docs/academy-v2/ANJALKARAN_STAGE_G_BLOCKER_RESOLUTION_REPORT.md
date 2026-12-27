# ANJALKARAN — STAGE G BLOCKER RESOLUTION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Baseline:** `fb85e1300e5586385c7f2b195145e7801ffa966e`
**Project / Backend:** `quizwiz-be479` / `anjalkaran-new` (`us-east4`)

---

## 1. Blocker Resolution Summary

| # | Blocker | Resolution | Status |
|---|---|---|---|
| 1 | Server-side pilot access enforcement not wired | Implemented `src/lib/cutover/pilot-gate-server.ts` (`verifyIdToken(token, true)` + fail-closed `appConfig/cutoverFlags` / `DEFAULT_CUTOVER_FLAGS`), `/api/cutover/pilot-status`, enforced on `/api/video/playback-token` (rejecting spoofed `userId` & unverified requests), wired `Authorization: Bearer` in `video-classroom-player.tsx`, and added fail-closed server gate on `/dashboard/video-classes`. | **RESOLVED** (`11/11` security matrix PASS) |
| 2 | `apphosting.yaml` missing `R2_*` Secret Manager bindings & runtime IAM | Bound all 6 server-only `R2_*` secrets with `availability: [RUNTIME]` in `apphosting.yaml` and granted `roles/secretmanager.secretAccessor` individually on those 6 secrets to `firebase-app-hosting-compute@quizwiz-be479.iam.gserviceaccount.com`. | **RESOLVED** (`6/6` IAM bindings verified) |
| 3 | Approved pilot account email placeholder (`[ENTER CONFIRMED ANJALKARAN LOGIN EMAIL]`) | Kept `pilotAllowlistEmails: []` and `academyV2PublicEnabled: false`; awaiting owner confirmation of the exact Firebase Auth email before populating `pilotAllowlistEmails` and deploying. | **AWAITING OWNER EMAIL** |

---

## 2. Production Preservation

- Existing `anjalkaran-new` live deployment (`36725aa3` Book Interest mobile hotfix), `master` (`308a9ffc`), student accounts, subscriptions, and hardened Firestore/Storage rules remain untouched.
- Existing quiz, examination, and subscription modules remain unaffected by the Academy 2.0 pilot gate.
