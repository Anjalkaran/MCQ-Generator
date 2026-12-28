# ANJALKARAN — H3 BROWSER UAT & VERIFICATION REPORT

**Date:** 28 December 2026
**Branch:** `stage-h1/launch-prep`
**Status:** **STOPPED AT `STAGE_H3_RELEASE_CANDIDATE_AWAITING_OWNER_FINAL_GO_LIVE_APPROVAL`**

---

## 1. Executed & Passed Browser / Live Verification

- **Live Public & SEO Routes (`10/10 HTTP 200`):** `/`, `/book-request`, `/bookstore`, `/refund-policy`, `/privacy`, `/support`, `/sitemap.xml`, `/robots.txt`, `/auth/login`, `/auth/register`.
- **8-Viewport Responsive Matrix (`verify-stage-g-isolated-browser.mjs`):** `16/16 PASS` (`0px` overflow across `320×640` to `1366×768`).
- **Isolated Unauthenticated Video Classroom Denial:** Incognito Playwright confirmed restricted notice and zero leaked `X-Amz-Signature=` URLs (`stage_g_unauth_video_classes_denied.png`), plus `HTTP 401` on `/api/cutover/pilot-status` and `/api/video/playback-token`.
- **Authenticated Pilot Video Classroom & Admin UAT (`4e08cd35-78cc-43c1-8d75-d3ef2ffa106f`):** Verified `1080p ↔ 360p` switching (`2:35 / 4:21` paused position, `Playing`/`PAUSED` state, `1.25x` speed, `CC` Tamil subtitles, reload persistence), `/dashboard/syllabus`, and `/dashboard/admin` (`0.0696 GB / 10 GB`).

---

## 2. Unexecuted / Blocked H3.1 Browser Tests (Honest Disclosure)

| H3.1 Requirement | Status | Blocker / Reason |
|---|---|---|
| Google Sign-In browser test using a separate ordinary non-pilot student account | **BLOCKED / UNEXECUTED** | No separate authorized ordinary student Google Sign-In credentials are available for automated browser login (creating unauthorized prod Auth accounts is prohibited). Server-side `verifyIdToken` + `12/12` security matrix + `401` unauth API + isolated incognito UI denial are verified. |
| Continuous 10-minute live browser signed URL expiry & auto-renewal wait | **UNEXECUTED (BROWSER WAIT)** | `refreshNonce` pre-expiry timer (`45s` before `expiresAt`), `600s` TTL bounds, and `HTTP 403` R2 expiry rejection are verified (`verify-video-renewal-and-r2-guards.ts`, `verify-prod-r2.mjs`). |
