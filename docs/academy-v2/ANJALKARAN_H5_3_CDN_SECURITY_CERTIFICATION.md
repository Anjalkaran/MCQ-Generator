# ANJALKARAN — STAGE H5.3 CDN SECURITY CERTIFICATION

**Date:** 29 December 2026 (IST)
**Staging Revision:** `anjalkaran-staging-web-00034-5b2` (`web:v34`)

---

## 1. Security & Isolation Verification

- **Private & Authenticated Routes (`/dashboard/*`, `/api/*`, `/auth/*`):** Strictly configured in `next.config.js` with `Cache-Control: private, no-store, no-cache, must-revalidate` and verified live returning `no-store, max-age=0` (`X-Cache: MISS`).
- **Authorized Requests Never Cached:** Requests carrying `Authorization` (Basic Auth on staging or Bearer tokens) bypass CDN caching (`X-Cache: MISS`), guaranteeing zero cross-user or signed-URL leakage.
- **Dynamic Launch Controls Freshness:** `/api/launch-controls` returns `no-store, max-age=0` (`1,763 ms` cold / `350 ms` warm), ensuring `completeCourse: COMING_SOON` and `bookSales: COMING_SOON` cannot be stale-cached.
- **Staging `noindex` Protection:** Every route returned `X-Robots-Tag: noindex, nofollow, noarchive`.
