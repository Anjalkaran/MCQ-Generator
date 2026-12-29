# ANJALKARAN — STAGE H6.1A INFRASTRUCTURE COST FORECAST

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Usage & Pricing Assumptions

- **Video Library:** `50` lessons (`~20 min` avg, `1080p` ~1.5 Mbps + `360p` ~400 Kbps) = `~15 GB` R2 storage (`10 GB` free tier -> `5 GB × $0.015/GB-mo ≈ $0.08/mo`).
- **Viewing & Progress:** `10` lessons/student/month (`~3.33 hrs/mo`, `80%` completion), `~3` signed URL requests/lesson (`30` R2 Class B ops/student/mo; `10M/mo` free), `~6` throttled `/api/video/progress` Firestore writes/lesson (`60` writes/student/mo) + `5` reads/student/mo.
- **Free Tiers Applied:** Cloudflare R2 (`10 GB` storage, `10M` Class B ops, **`$0.00/GB` egress**); Firestore Spark/Blaze free daily quota (`50K` reads/day, `20K` writes/day); Firebase Auth (`50K` MAU free); App Hosting (`$0.00` idle / existing Cloud Run allocation).

---

## 2. Monthly Cost Forecast (100 / 500 / 1,000 / 5,000 Active Students)

| Component | 100 Students | 500 Students | 1,000 Students | 5,000 Students |
|---|---:|---:|---:|---:|
| R2 Storage (`15 GB`) & Egress (`$0/GB`) | $0.08 | $0.08 | $0.08 | $0.08 |
| R2 Class B Ops (`3K`–`150K`/mo) | $0.00 (free) | $0.00 (free) | $0.00 (free) | $0.00 (free) |
| Firestore Reads/Writes (`/api/video/progress` + `lessons`) | $0.00 (free) | $0.00 (free) | $0.00 (free) | ~$0.05 (small overage above 20K/day peak) |
| Firebase Auth & Cloud Monitoring | $0.00 | $0.00 | $0.00 | $0.00 |
| App Hosting / Cloud Run (incremental video API) | ~$0.00 | ~$0.10 | ~$0.25 | ~$1.20 |
| **Estimated Total Incremental Monthly Cost** | **~$0.08** | **~$0.18** | **~$0.33** | **~$1.33** |

*(All 4 tiers remain well below the `$5.00/month` operational threshold; zero additional paid infrastructure provisioned.)*
