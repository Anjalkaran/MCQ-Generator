# ANJALKARAN — STAGE H6.0 SIGNED URL RENEWAL TEST REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Signed URL TTL & Renewal Verification (`task-7110`)

- **Executed Suite:** `npx tsx scripts/verify-video-renewal-and-r2-guards.ts`
  - `concurrent_upload_safeguard_max_5`: **PASS**
  - `aggregate_storage_limit_enforced`: **PASS**
  - `signed_url_ttl_and_renewal_window`: **PASS** (`3 / 3 PASS`)
- **TTL Configuration:** `playback-token/route.ts` issues `cloudflare_r2` signed URLs with `R2_SIGNED_URL_TTL_SECONDS` (`600s` / 10 minutes default) for both video (`providerAssetId` / `lowDataAssetId`) and WebVTT captions (`subtitleObjectKey`).
- **Live Browser 10-Minute Continuous Expiry Run:** Deferred to interactive owner-assisted staging/pilot browser UAT (not simulated as elapsed in this automated pass; unit/API TTL & renewal window logic verified `3/3 PASS`, and Stage H1 previously verified `1080p <-> 360p` position/speed/CC preservation).
