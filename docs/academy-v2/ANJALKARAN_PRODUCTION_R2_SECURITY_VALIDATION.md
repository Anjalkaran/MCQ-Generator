# ANJALKARAN — PRODUCTION R2 SECURITY VALIDATION

**Architecture:** Cloudflare R2 Standard Storage (no Cloudflare Stream).

## Verified Controls (Staging R2 + Code Audit)
1. **Zero Client Secret Exposure:** Audited `src/` — `R2_SECRET_ACCESS_KEY` is read strictly server-side (`src/lib/video/r2-client.ts`, `/api/video/*`); zero `NEXT_PUBLIC_*` references.
2. **Signed Playback & Access Enforcement (Staging Verified):**
   - `DRAFT` lessons rejected (`403 LESSON_UNPUBLISHED`).
   - Free, Test Batch, Expired, and Cross-Exam students rejected (`403`).
   - Complete Course & Legacy Premium students authorized (`200`), HTTP `206` Range seeking verified.
   - Two-device access lock enforced (`users/{uid}/devices`).
3. **Signed URL Revocation Limitation:** A signed R2 URL (`R2_SIGNED_URL_TTL_SECONDS=600`) remains valid up to `600s` once issued; entitlement/device-lock checks block *new* token issuance immediately rather than revoking already-issued URLs mid-window.
4. **Draft Protection:** `A-EP001` and unapproved classroom videos remain strictly `DRAFT`.
