# Stage 7 — Protected Video Playback Acceptance

- **Live Cloudflare Stream Playback Status:** **BLOCKED (Awaiting Owner Cloudflare Stream Credentials & Cloud Staging)**
- **Server-Side Entitlement & Token API Status:** **PASS (Local Staging Emulator)**

## Entitlement Matrix Verified (`10/10` Direct API + Atomic Race Test)
- Anonymous visitor → `400` (**PASS**)
- Free Account → `403 SUBSCRIPTION_REQUIRED` (**PASS**)
- Active `Pro — Test Series` → `403 PREMIUM_VIDEO_REQUIRED` (**PASS** — does NOT unlock Premium videos)
- Expired subscriber → `403 SUBSCRIPTION_EXPIRED` (**PASS**)
- Unpublished `DRAFT` lesson → `403 LESSON_UNPUBLISHED` (**PASS**)
- Active `Premium — Video + Test Series` Device 1 & 2 → `200` with opaque watermark `AA-BDFF-A5E8` (**PASS**)
- 3rd active device (including concurrent 3-device race) → `403 DEVICE_LIMIT_EXCEEDED` (**PASS**)

## Honest Security Limitations
- Already-issued short-lived signed playback tokens remain valid until their 30-minute `exp` timestamp (natural TTL expiry).
- Signed URLs + domain restrictions + opaque watermarks deter sharing and direct downloads, but cannot guarantee prevention of OS-level screen recording.
