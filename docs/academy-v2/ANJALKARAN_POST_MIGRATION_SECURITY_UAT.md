# ANJALKARAN — POST-MIGRATION SECURITY & REGRESSION UAT

**Date:** 28 December 2026
**Live Revision:** `anjalkaran-new-build-2026-12-27-008` (`b47822c9`)

---

## 1. Live, Automated & Unexecuted Test Distinction

- **Live Production HTTP Checks (Executed Post-Migration):**
  - `https://anjalkaran.in/` (`HTTP 200`), `/book-request` (`HTTP 200`), `/robots.txt` (`HTTP 200`), `/sitemap.xml` (`HTTP 200`), unauthenticated `/api/cutover/pilot-status` (`HTTP 401`).
- **Automated Security & Safeguard Suites (Verified on `stage-h1/launch-prep`):**
  - `11/11` pilot access security matrix (`verify-pilot-access-security.ts`)
  - `41/41` B1 + `20/20` E expanded security emulator suites
  - `3/3` distributed concurrent upload (`MAX_CONCURRENT_ADMIN_UPLOADS = 5`), aggregate `10 GB` storage limit, and `600s` TTL bounds (`verify-video-renewal-and-r2-guards.ts`)
  - `9/9` R2 production isolation (`WEUR`) + `7/7` complete SHA-256 integrity
  - GCP budget `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f` (`425 INR` / `~$5.00 USD`) active; Cloudflare R2 usage at `0.0696 GB / 10 GB` (Cloudflare notifications configured separately).
- **Unexecuted Live Browser Tests (Explicitly Disclosed):**
  1. Continuous 10-minute live browser idle/playback signed-URL auto-renewal wait (`refreshNonce` timer & `403` expiry verified at code/R2 level).
  2. Live browser Google Sign-In with a separate ordinary non-pilot student account (server-side `verifyIdToken` + `11/11` matrix + `401` unauth API + isolated incognito UI denial verified).
