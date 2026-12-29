# ANJALKARAN — STAGE H5.4 LIVE CACHE SECURITY AND PERFORMANCE REPORT

**Date:** 29 December 2026 (IST)
**Live Production Revision:** `anjalkaran-new-build-2026-12-28-003` (`master` `c7767099` — unchanged)
**Staging Revision:** `anjalkaran-staging-web-00034-5b2` (`web:v34`)

---

## 1. Cache Security Posture

1. **`/book-request` Isolation:** Removed `/book-request` from `staticPublicRoutes` in `next.config.js` on both `stage-h5/content-readiness` (`5160da5f`) and `release/h5-4-cdn-headers` (`db52e599`), and explicitly assigned `Cache-Control: private, no-store, no-cache, must-revalidate` so dynamic form/submission state is never publicly cached.
2. **Authenticated & API Routes:** `/dashboard/:path*`, `/api/:path*`, and `/auth/:path*` remain enforced with `Cache-Control: private, no-store, no-cache, must-revalidate`.
3. **Static Public Routes Only:** Public edge caching (`s-maxage=300, stale-while-revalidate=3600`) is scoped exclusively to `/`, `/refund-policy`, `/privacy`, and `/support`.

---

## 2. Live Production Measurement Status

- Because production CDN deployment is **deferred** pending the 72-hour stabilization gate (`2026-12-31T17:55:55Z`), live production `X-Cache` / `Age` / `Cache-Control` verification will be executed immediately after authorized production cutover of `release/h5-4-cdn-headers` (`db52e599`).
- Staging `web:v34` security headers were previously verified in `ANJALKARAN_H5_3_CDN_SECURITY_CERTIFICATION.md`.
