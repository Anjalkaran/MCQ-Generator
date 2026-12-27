# ANJALKARAN — STAGE G CLOSURE REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Live Pilot Revision:** `anjalkaran-new-build-2026-12-27-008` (`2026-12-27T17:45:57.078991Z`, commit `b47822c9`)
**Rollback Revision:** `anjalkaran-new-build-2026-12-27-007` (`2026-12-27T16:57:47.776594Z`, commit `160f5871`)
**Status:** **STAGE G TECHNICALLY CLOSED — STOPPED AT STAGE H PUBLIC LAUNCH APPROVAL GATE**

---

## 1. Stage G Closure Summary

1. **Production Infrastructure:** `anjalkaran-videos-prod` (`WEUR`, Private, `69,626,499 B` / `0.0696 GB`) **9/9 PASS**, `7/7` complete SHA-256 integrity verified, `6/6` runtime `R2_*` secrets bound in `apphosting.yaml` with least-privilege `secretAccessor` IAM.
2. **Expenditure Monitoring:** GCP budget `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f` (`425 INR` / `~$5.00 USD`, `50%/80%/100%`) active on `quizwiz-be479`; existing `₹5,000` budget preserved; `2 GB`/`20 MB` upload limits and `7/9/10 GB` storage warnings active.
3. **Security & Pilot Isolation:** `academyV2PublicEnabled: false`, `pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com']` (`uid: VFsotf3ZHah9hpat1tIbODFGe9b2`), `11/11` pilot security matrix PASS, `41/41` B1 + `20/20` E security emulator PASS, isolated incognito `/dashboard/video-classes` denial PASS, live unauth `/api/cutover/pilot-status` `HTTP 401`.
4. **Live Classroom & Regression:** Both private Tamil pilot lessons (`A-EP001` `1080p` + `.vtt` and `B-MATH-EP002` `1080p`/`360p` + `.vtt`) live for pilot account; `16/16` viewport checks (`320`–`1366px`) PASS; `/` (`200`), `/book-request` (`200`) operational.
5. **Commercial Restrictions Maintained:** All 10 commercial services (Complete Course, Bookstore, GST, Shipping, COD, Bulk Notifications) remain **INACTIVE**.

---

## 2. Outstanding Owner Decisions Before Stage H

1. **Owner UAT Sign-Off:** Confirm satisfaction with `A-EP001` and `B-MATH-EP002` in `https://anjalkaran.in/dashboard/video-classes` (including paused `360p → 1080p` switch, interrupted during host restart).
2. **Classroom Content Approval:** Approve final versions of `A-EP001` / `B-MATH-EP002` (after BODMAS digital-pen pacing refinements) before any public publication.
3. **Production Migration & Public Launch Authorization:** Approve `scripts/migrate-prod-to-academy-v2.ts` (post-backup) and flipping `academyV2PublicEnabled: true` in Stage H.
4. **Commercial Activations (Separate):** Approve `TaxConfig` (accountant), `/refund-policy`, Complete Course / Bookstore launch toggles, and external shipping/notification credentials.
