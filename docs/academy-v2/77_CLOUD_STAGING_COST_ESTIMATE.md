# Stage 7 — Cloud Staging Cost & Resource Estimate (Owner Approval Required)

*Prepared using current official Firebase (Blaze) and Cloudflare Stream pricing. No billable resources have been created.*

## 1. Firebase Cloud Staging (`anjalkaran-staging`, `asia-south1`)
| Service | Free Allowance (Monthly) | Staging Usage Estimate | Estimated Monthly Cost |
|---|---|---|---|
| Firebase Authentication (Email/Password + Google) | 50,000 MAU free | ~15 synthetic testers | **$0** |
| Cloud Firestore | 50K reads / 20K writes / 20K deletes per day + 1 GiB storage | <5K reads/day, <50 MB | **$0** |
| Firebase Storage (12 PDFs + Thumbnails) | 5 GB storage, 1 GB/day download | <200 MB | **$0** |
| Firebase App Hosting (Cloud Run + Cloud Build) | 2M requests / 180K vCPU-sec / 120 build-min free | Low staging traffic (~20 builds/mo) | **$0 – $5 / mo** |
| Google Secret Manager | 6 active secret versions free ($0.06/secret/mo above) | ~10 staging secrets | **~$0.30 / mo** |

## 2. Cloudflare Stream (Protected Video Pilot + Staging)
| Metric | Official Rate | Pilot Estimate (`A-EP001` = ~86 min total EN+HI+TA) | Estimated Monthly Cost |
|---|---|---|---|
| Video Storage | **$5.00 per 1,000 minutes stored / month** | 100–500 min stored in pilot | **$5.00 / mo** (minimum unit) |
| Video Delivery | **$1.00 per 1,000 minutes delivered** | ~1,000 min staging QA playback | **$1.00 / mo** |

## 3. Summary & Budget Alert Notice
- **Estimated Total Staging + Pilot Recurring Cost:** **~$6 to $12 USD / month** (~₹500–₹1,000/month).
- **Unexpected Charge Risks:** Unbounded automated load tests, public unauthenticated video loops (prevented by Basic Auth staging gate + signed URLs), or accidental high-volume Cloud Build triggers.
- **Budget Alerts:** Configure a Google Cloud Billing budget alert at **$10 / $20 / $50** (50%, 80%, 100%). **Important:** Cloud billing budget alerts send email/PubSub notifications and **do NOT automatically cap or shut off charges**.
