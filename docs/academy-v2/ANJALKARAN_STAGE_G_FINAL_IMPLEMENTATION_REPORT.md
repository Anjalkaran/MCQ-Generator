# ANJALKARAN — STAGE G FINAL IMPLEMENTATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Deployed Commit:** `e526382a650add0487b6158af455f4acde436caf`
**Deployed Production Revision:** `anjalkaran-new-build-2026-12-27-006` (`2026-12-27T15:45:18.966687Z`, `STATUS: True`)
**Rollback Target:** `anjalkaran-new-build-2026-12-27-004` (`2026-12-27T13:56:12.040560Z`, `hotfix/book-interest-mobile` `36725aa3`)
**Status:** **DEPLOYED TO CONTROLLED INTERNAL PILOT — STOPPED AT STAGE G FINAL OWNER ACCEPTANCE GATE**

---

## 1. Completed & Verified

1. **Pilot Account Verified:** `shanmugasundaram.tsm@gmail.com` confirmed in `quizwiz-be479` Firebase Auth (`uid: VFsotf3ZHah9hpat1tIbODFGe9b2`, `emailVerified: true`).
2. **Production R2 Infrastructure (`anjalkaran-videos-prod`, `WEUR`):** `9/9 PASS` (`verify-prod-r2.mjs`), `6/6` `R2_*` secrets in `quizwiz-be479` Secret Manager with `availability: [RUNTIME]` in `apphosting.yaml` and least-privilege `secretAccessor` IAM for `firebase-app-hosting-compute@quizwiz-be479.iam.gserviceaccount.com` + App Hosting backend agent.
3. **Server-Side Pilot Gate (`11/11 PASS`):** `DEFAULT_CUTOVER_FLAGS` (`academyV2PublicEnabled: false`, `pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com']`, `r2ProdBucketReady: true`) enforced server-side via `verifyIdToken(token, true)` on `/api/cutover/pilot-status`, `/api/video/playback-token`, and `/dashboard/video-classes`.
4. **Fresh Pre-Deployment Checks:** `tsc --noEmit` (`0`), `npm run lint` (`0` errors), `npm run build` (`0`), `36/36` unit/regression, `41/41` B1 security emulator, `20/20` E expanded security emulator, `11/11` pilot security matrix, `9/9` prod R2 checks.
5. **Live Post-Deployment Verification (`anjalkaran-new-build-2026-12-27-006`):**
   - HTTP: `/` (`200`), `/book-request` (`200`), `/robots.txt` (`200`), `/sitemap.xml` (`200`), unauth `/api/cutover/pilot-status` (`401`), unauth `/api/video/playback-token` (`401`).
   - Browser (`https://anjalkaran.in`): `/` desktop `1366×768` (`0px` overflow), `/book-request` mobile `360×800` (`0px` overflow), `/dashboard/video-classes` mobile `360×800` (`/api/cutover/pilot-status` `200`, `0px` overflow under active authenticated session), `/auth/login` mobile `360×800` (`0px` overflow).
6. **Mandatory Restrictions Preserved:** `academyV2PublicEnabled: false`, zero production migrations, all commercial services (Complete Course, Bookstore, GST, Shipping, COD, Bulk Notifications) remain **INACTIVE**.

---

## 2. Owner UAT Pending Before Stage H

Owner personal UAT using `shanmugasundaram.tsm@gmail.com` on `https://anjalkaran.in/dashboard/video-classes` (following `ANJALKARAN_INTERNAL_PILOT_UAT_REPORT.md`) and explicit **Stage G Final Owner Acceptance** before any Stage H public launch.
