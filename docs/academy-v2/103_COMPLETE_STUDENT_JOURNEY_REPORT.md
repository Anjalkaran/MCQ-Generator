# Stage 8 — Complete Student Journey Test Report

- **Local Staging Emulator Core Flows (Stages 4–8):** `PASS — LOCAL`
- **Live Cloud Staging End-to-End Student Journey (with real Razorpay Test-Mode + real Cloudflare Stream):** `NOT TESTED` (`BLOCKED` until `anjalkaran-staging`, Cloudflare Stream, and Razorpay Test-Mode credentials are provisioned)

## Queued Live Cloud Staging Journey (To Execute Immediately Upon Unblocking)
`Registration -> Login -> Exam Selection -> Course Selection -> Razorpay Test Payment -> Server Webhook Enrollment -> Cloudflare Stream Masterclass Playback -> EN/HI/TA Language Switch -> Per-Language Chapter Seeking -> Protected PDF Access -> Practice Mode -> Server-Authoritative Formal Exam (/api/exam/start & /api/exam/submit) -> Results -> Progress & 2-Device Revocation`
