# ANJALKARAN — STAGE H5.3 PERFORMANCE COMPARISON

**Date:** 29 December 2026 (IST)

---

| Environment / Revision | Route | Cold (`ms`) | Warm (`ms`) | Notes |
|---|---|---:|---:|---|
| Production (`anjalkaran-new-build-2026-12-28-003`) | `/` | `5,875 ms` | `637 ms` (`p50`) / `1,459 ms` (`p95`) | Pre-CDN config |
| Staging (`anjalkaran-staging-web-00034-5b2`) | `/` | `12,474 ms` | `505 ms` | Basic Auth forces `X-Cache: MISS` |
| Staging (`anjalkaran-staging-web-00034-5b2`) | `/book-request` | `314 ms` | `460 ms` | Zero-cost (`minInstances=0`) |
| Staging (`anjalkaran-staging-web-00034-5b2`) | `/refund-policy`, `/privacy`, `/support` | `334–538 ms` | `321–474 ms` | Consistent sub-500ms warm |
