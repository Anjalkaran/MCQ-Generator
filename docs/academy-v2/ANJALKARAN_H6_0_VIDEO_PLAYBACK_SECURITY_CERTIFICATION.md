# ANJALKARAN — STAGE H6.0 VIDEO PLAYBACK SECURITY CERTIFICATION

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Server-Side Authorization & Anti-Bypass Controls (`src/app/api/video/playback-token/route.ts`)

- **Authentication & Identity:** `verifyPilotAccessFromRequest` (`401` unauthenticated) + `SPOOFED_IDENTITY_DENIED` (`403` if `userId !== pilotAuth.uid`).
- **Internal Pilot Isolation:** `isInternalPilot === true` enforces `PILOT_CONTENT_RESTRICTED` (`403`) for ordinary Free and Pro students even when `academyV2PublicEnabled: true`.
- **Registered Asset & Path Safety:** `isSafeObjectKey` rejects traversal; `extractRegisteredAssetIds` blocks `ARBITRARY_OBJECT_KEY_DENIED` (`403`); unpublished lessons/variants return `LESSON_UNPUBLISHED` (`403`).
- **Rate Limiting:** Sliding-window `20` requests / `60s` per user+IP (`429` + `Retry-After`).
- **Direct R2 Access:** `anjalkaran-videos-prod` bucket public access is **Disabled**; all playback uses short-lived SigV4 presigned URLs (`R2_SIGNED_URL_TTL_SECONDS`, default `600s`).

---

## 2. Executed Security Verification (`task-7110` + Live Probe)

| Suite / Check | Result | Notes |
|---|---|---|
| `scripts/verify-pilot-access-security.ts` | **12 / 12 PASS** | Covers default fail-closed, unauth, non-pilot Free/Pro denial, spoofed UID, expired token, direct API bypass, no admin elevation, revoked pilot, and H3 internal pilot isolation |
| `scripts/test-r2-unit.ts` | **PASS** | Endpoint guard, SigV4 presigning, 7/9/10 GB warnings |
| Live `POST https://anjalkaran.in/api/video/playback-token` (unauthenticated) | **HTTP 401** | Verified directly against live production |
