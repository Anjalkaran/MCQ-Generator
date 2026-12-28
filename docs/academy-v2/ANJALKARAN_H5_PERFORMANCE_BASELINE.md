# ANJALKARAN — STAGE H5 PERFORMANCE BASELINE

**Date:** 29 December 2026 (IST)
**Live Target:** `https://anjalkaran.in/` (`anjalkaran-new-build-2026-12-28-003`)

---

## 1. Measured Cold vs Warm Latency (`task-6673` & `task-6707`)

- **Initial Cold-Start Sample (`task-6673`):** `5,875 ms` (Cloud Run container cold boot + Next.js server initialization).
- **20 Consecutive Live Samples (`task-6707`):**
  `1889, 673, 597, 1407, 661, 565, 552, 1451, 640, 637, 547, 573, 547, 564, 649, 560, 701, 1459, 655, 575` ms.
  - **Min:** `547 ms`
  - **p50 (Median):** **`637 ms`**
  - **p95:** **`1,459 ms`**
  - **p99 / Max:** **`1,889 ms`**

---

## 2. Bottleneck Analysis & Zero-Cost Optimizations

1. **Root Cause of `5,875 ms` Spike:** Cloud Run scale-to-zero cold start when no warm instance is serving traffic (`minInstances` not set, keeping idle cost `$0`).
2. **Application-Level Zero-Cost Improvements Implemented (`next.config.js` on `stage-h5/content-readiness`):**
   - Added `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600` in `next.config.js` (`headers()`) **exclusively** for static public marketing routes (`/`, `/book-request`, `/refund-policy`, `/privacy`, `/support`), preserving `X-Robots-Tag: noindex, nofollow, noarchive` in staging and **never** caching `/dashboard/*` or `/api/*`.
   - Allows Firebase App Hosting CDN to serve cached public HTML during Cloud Run cold starts without enabling paid `minInstances`.
