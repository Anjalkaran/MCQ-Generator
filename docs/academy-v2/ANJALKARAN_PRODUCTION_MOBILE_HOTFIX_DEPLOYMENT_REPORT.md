# ANJALKARAN — PRODUCTION MOBILE HOTFIX DEPLOYMENT REPORT

**Project:** `quizwiz-be479` (`anjalkaran-new`, `us-east4`)  
**Hotfix Branch:** `hotfix/book-interest-mobile`  
**Deployed Commits:** `a84de857` (responsive Book Interest + `SocialLinksSidebar`) + `36725aa3` (`min-w-0` on `<main>` in `src/app/dashboard/layout.tsx`)  
**Deployment Completed:** `2026-12-27 19:26:43`  
**Security Rules:** Preserved untouched (`firestore.rules` `7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, `storage.rules` `d42d5055-0ac2-4644-b54e-751ce16fe9cb`).

---

## Live Production Post-Deployment Verification (`https://anjalkaran.in`)
- **HTTP Smoke Checks:** `/` (`200`), `/book-request` (`200`), `/dashboard/upgrade` (`200`), unauthenticated `/api/bookstore/admin/interest` (`401`).
- **Authenticated 8-Viewport Admin Browser UAT (`/dashboard/admin?section=book-interest`):**
  - `320x800`, `360x800`, `390x844`, `414x896`, `768x1024`, `1024x768`, `1280x800`, `1920x1080`: **`8 / 8 PASS`** (`0px` clipping).
  - Both CSV buttons (`Demand Summary CSV`, `Customer Responses CSV`) and all 6 summary cards fit cleanly within viewport.
  - 9-book Printing Demand table scrolls smoothly inside its own `overflow-x-auto` wrapper.
  - Fixed "Follow Us" social strip absent (`count=0`) on `/dashboard/admin`.
  - **Reconciled Live Counts (zero PII):** `38` Unique Interested Customers, `143` Total Book Requests (`44` MTS, `39` Postman/MG, `60` PA/SA, `38 / 38` Today / Last 7 Days).
  - **Rollback Commit:** `78371b69` (`release/book-request-prod`).
