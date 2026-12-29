# ANJALKARAN — STAGE H6.0 VIDEO INFRASTRUCTURE COST FORECAST

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Current Baseline (`anjalkaran-videos-prod`, `WEUR`)

- **Current R2 Storage:** `0.0696 GB` (`7/7` objects for `A-EP001` & `B-MATH-EP002`) out of `10 GB` free tier (`$0.00/mo` storage, `$0.00` egress on Cloudflare R2).
- **Assumptions for Forecast:**
  - Average `1080p` + `360p` lesson watched at `360p` mobile (`~100 MB`) / `1080p` (`~350 MB`) -> blended `200 MB` per lesson view.
  - `10` lessons/student/month, `600s` signed URL TTL (`~3` signed URL requests per 30-min lesson = `30` Class B ops/student/month), `50` full course lessons stored (`~15 GB` total R2 storage -> `5 GB` above `10 GB` free tier ≈ `$0.075/mo`).
  - Cloudflare R2 egress is **`$0.00/GB`** (zero egress fees); Class B ops (`GET`/range) free tier is `10M/mo`.

---

## 2. Monthly R2 Cost Forecast by Active Classroom Students

| Active Students | Est. Monthly Storage (`15 GB`) | Est. Monthly Class B Ops | Est. Egress (`$0/GB`) | Est. Monthly R2 Cost (USD) |
|---:|---:|---:|---:|---:|
| **100** | ~$0.08 | ~3,000 (free tier) | $0.00 | **~$0.08 / mo** |
| **500** | ~$0.08 | ~15,000 (free tier) | $0.00 | **~$0.08 / mo** |
| **1,000** | ~$0.08 | ~30,000 (free tier) | $0.00 | **~$0.08 / mo** |
| **5,000** | ~$0.08 | ~150,000 (free tier) | $0.00 | **~$0.08 / mo** |

*(Note: Even with 200 lessons = `~60 GB` stored, storage cost is `50 GB × $0.015 ≈ $0.75/mo`, well within the `$5.00/mo` threshold; R2 zero-egress keeps bandwidth costs at `$0.00` across all 4 student tiers.)*
