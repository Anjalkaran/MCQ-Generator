# ANJALKARAN — PRODUCTION CLOUDFLARE R2 CONFIGURATION (B2)

**Architecture Decision:** Retain **Cloudflare R2 Standard Storage** (owner-approved pivot; do NOT introduce Cloudflare Stream).  
**Status:** Staging R2 verified (`anjalkaran-videos-staging`); Production R2 bucket & Secret Manager provisioning **awaiting owner approval** before creating billable resources.

---

## 1. Existing Staging Implementation Verified
- **Adapter & Client (`src/lib/video/r2-client.ts`, `src/lib/video/provider.ts`):**
  - Uses server-only env vars (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_SIGNED_URL_TTL_SECONDS=600`).
  - Audited `src/`: zero `NEXT_PUBLIC_*` exposure of `R2_SECRET_ACCESS_KEY` or signing credentials.
- **Security Controls Implemented:**
  - Private bucket (public URL disabled, zero public bucket listing).
  - Short-lived signed GET/PUT URLs (`600s` TTL).
  - Entitlement & draft status validation (`403 LESSON_UNPUBLISHED`, `403` Free/Test Batch/Expired/Cross-Exam).
  - Atomic two-device access lock (`users/{uid}/devices`).
  - HTTP `206` Range request seeking & playback resume.

## 2. Proposed Isolated Production Configuration (Requires Owner Approval)
1. **Bucket:** `anjalkaran-videos-prod` (Cloudflare R2, APAC region, Standard Storage, Public Development URL disabled).
2. **API Token:** Least-privilege token scoped exclusively to `anjalkaran-videos-prod` (`Object Read & Write`).
3. **CORS Policy:** Restricted strictly to `https://anjalkaran.in` and `https://www.anjalkaran.in` (`GET`, `HEAD`, `PUT`, `Range` header allowed).
4. **Secret Manager (`quizwiz-be479`):** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME=anjalkaran-videos-prod`, `R2_ENDPOINT`, `R2_SIGNED_URL_TTL_SECONDS=600`.
5. **Estimated Cost:** `$0.015 / GB-month` storage + `$0.00` egress + free tier `1M` Class A / `10M` Class B ops/month (estimated `< $1–$3 / month` for initial masterclasses).
6. **Draft Protection:** `A-EP001` and all draft lessons remain `DRAFT` until explicit owner publication approval.
