# ANJALKARAN — STAGE H6.1A PLAYBACK SECURITY CERTIFICATION

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Security Verification Summary (Automated vs Browser)

| Control / Check | Automated / Live API | Live Browser UAT | Notes |
|---|---|---|---|
| Unauthenticated `/api/video/playback-token` & `/api/video/progress` | **PASS** (`401` live + `01` unit) | — | Fail-closed |
| Non-pilot Free/Pro denial on `isInternalPilot` lessons | **PASS** (`02`, `03`, `11` unit) | **BLOCKED** | Awaiting owner Free/Pro login |
| Direct R2 URL / arbitrary key access | **PASS** (`ARBITRARY_OBJECT_KEY_DENIED` + bucket private) | — | Zero public R2 access |
| Signed URL expiry & renewal (`600s` TTL) | **PASS** (`3/3` renewal & guard checks) | **NOT TESTED** | Awaiting 10+ min owner pilot playback |
| Mid-session entitlement revocation | **PASS** (`ACCOUNT_REVOKED` `403` + expiry check) | **NOT TESTED** | See residual access window below |

---

## 2. Maximum Residual Access Window After Entitlement Revocation

- **New Token Requests (`/api/video/playback-token`):** **0 seconds** (revoked/expired entitlements are rejected immediately on the next token or renewal request with `HTTP 403`).
- **Already-Issued R2 Signed URLs:** Maximum **`600 seconds` (10 minutes)** (`R2_SIGNED_URL_TTL_SECONDS`, default `600`), because Cloudflare R2 SigV4 presigned URLs are stateless until expiry.
- **Note:** Automated tests are NOT marked as browser UAT; full interactive browser certification awaits `ANJALKARAN_H6_1A_OWNER_BROWSER_UAT_GUIDE.md`.
