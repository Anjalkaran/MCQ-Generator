# ANJALKARAN — STAGE H5.3 STAGING CDN DEPLOYMENT REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Staging Build & Revision:** `web:v34` (`81a7080f-88fe-4583-b403-95e0b9c3d24f`) → **`anjalkaran-staging-web-00034-5b2`** (`100%` traffic)
**Production Status:** **UNTOUCHED** (`anjalkaran-new-build-2026-12-28-003`)

---

## 1. Observed Live Staging Headers (`task-6859`)

| Route | HTTP | Cold (`ms1`) | Warm (`ms2`) | `Cache-Control` | `X-Robots-Tag` | `X-Cache` |
|---|---:|---:|---:|---|---|---|
| `/` | `200` | `12,474 ms` | `505 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/book-request` | `200` | `314 ms` | `460 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/refund-policy` | `200` | `538 ms` | `321 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/privacy` | `200` | `334 ms` | `474 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/support` | `200` | `430 ms` | `360 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/dashboard` | `200` | `307 ms` | `800 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/auth/login` | `200` | `320 ms` | `298 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |
| `/api/launch-controls` | `200` | `1,763 ms` | `350 ms` | `no-store, max-age=0` | `noindex, nofollow, noarchive` | `MISS` |

## 2. Finding on Staging `X-Cache: MISS`

Because `anjalkaran-staging` requires `Authorization: Basic ...` on every request (`src/middleware.ts`), Firebase Hosting CDN + Next.js **correctly** bypasses public caching (`no-store, max-age=0`, `X-Cache: MISS`) to prevent caching authenticated responses. Actual CDN `HIT` behavior on unauthenticated `/` requires testing without `Authorization` (production App Hosting rollout, gated on owner approval).
