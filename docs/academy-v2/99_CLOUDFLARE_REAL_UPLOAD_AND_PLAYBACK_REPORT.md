# Stage 8 — Cloudflare Real Upload & Protected Playback Report

- **Server-Side Implementation & Local Emulator Entitlements:** `PASS — LOCAL`
- **Live Cloudflare Stream Pilot Upload & Playback:** `BLOCKED`

## Reconciled Environment Variables (5 Required + 1 Optional)
- **Required (5):** `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN`, `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`
- **Optional (1):** `CLOUDFLARE_ALLOWED_ORIGINS` (defaults to `anjalkaran.in,staging.anjalkaran.in`)

## Pilot Readiness
- Once provisioned in staging Secret Manager, upload 1 owner-approved `A-EP001` masterclass privately, verify processing, duration (`1820s` EN / `1726s` HI / `1621s` TA), signed RS256 playback, chapter seeking, expiry rejection, and 2-device limits before uploading remaining masterclasses.
- Protected streaming deters casual sharing/direct downloads but cannot guarantee complete prevention of OS-level screen recording.
