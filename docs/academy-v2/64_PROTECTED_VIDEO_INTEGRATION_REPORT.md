# Stage 6 — Protected Video Infrastructure Integration Report

- **Provider Adapter:** `src/lib/video/provider.ts` (Cloudflare Stream RS256 signed JWT + Staging Mock fallback)
- **Admin Upload API:** `src/app/api/video/upload-url/route.ts` (Cloudflare Stream Direct Creator Upload)
- **Playback Token API:** `src/app/api/video/playback-token/route.ts`
- **Status:** **PASS (Server-Side APIs & Staging Simulation)** | **PENDING (Live Cloudflare Stream Credentials)**

## Implemented Capabilities
- **Authorized Admin Upload (`/api/video/upload-url`):** Verifies Firebase Admin ID token + Admin role, requests Cloudflare Stream Direct Creator Upload URL with `requireSignedURLs: true` and `allowedOrigins` domain lock, writes `auditLogs`, and returns a clearly labelled `PENDING_CLOUDFLARE_CREDENTIALS` staging simulation descriptor when secrets are absent.
- **Zero Browser Credential Exposure:** All Cloudflare API tokens and RS256 signing keys are read strictly in Node.js server routes (`export const runtime = 'nodejs'`).
- **Protected Playback Flow (`/api/video/playback-token`):** Enforces authentication, account revocation check, `PUBLISHED` lesson check, strict `Premium — Video + Test Series` entitlement (`Pro — Test Series` denied with `403 PREMIUM_VIDEO_REQUIRED`), expiry check, server-side 2-device limit (`403 DEVICE_LIMIT_EXCEEDED`), short-lived 30-min signed token, and privacy-safe opaque watermark (`AA-XXXX-XXXX`).
- **Honest Security Note:** Signed URLs, origin restrictions, non-downloadable HLS, and opaque watermarks deter casual sharing and direct URL theft; they do not guarantee prevention of OS-level screen recording.

## Required Owner Configuration for Live Cloudflare Stream
| Server Environment Variable | Purpose | Minimum Permission |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Target Cloudflare account identifier | Account ID |
| `CLOUDFLARE_STREAM_API_TOKEN` | Server-side Direct Creator Upload API token | `Stream:Edit` scoped to target account |
| `CLOUDFLARE_STREAM_CUSTOMER_CODE` | Customer subdomain (`customer-<code>.cloudflarestream.com`) | Read from Stream dashboard |
| `CLOUDFLARE_STREAM_SIGNING_KEY_ID` | Signing key ID (`kid`) for RS256 JWTs | Created via Cloudflare Stream Keys API |
| `CLOUDFLARE_STREAM_SIGNING_KEY_PEM` | Base64-encoded PKCS8 PEM private key | Server secret only (never in Git/browser) |
| `CLOUDFLARE_ALLOWED_ORIGINS` | Comma-separated allowed embed domains | `anjalkaran.in,staging.anjalkaran.in` |
