# Stage 6 — Focused Security Review

*Note: This review reflects automated tests and source-code inspection in an isolated staging emulator; it is NOT an independent third-party security certification.*

| Domain | Controls Implemented & Verified | Status / Residual Risk |
|---|---|---|
| **Authentication & Admin Authorization** | Firebase Auth + server-side `verifyIdToken()` on `/api/video/upload-url` and protected `/api/pdf-proxy`; `isAdmin()` check in `firestore.rules.v2.draft` | **PASS** |
| **Firestore & Storage Rules** | `20/20` automated emulator rule tests pass (blocks student self-escalation of `isPro`/`planTier`, forged payments, cross-user reads, unauthorized uploads) | **PASS** (Draft rules not yet deployed to prod) |
| **Protected Video Tokens & Device Limit** | `10/10` direct API tests pass: strict `Premium` check (`Pro` denied `403`), `DRAFT` lesson denied (`403`), 3rd active device denied (`403 DEVICE_LIMIT_EXCEEDED`), opaque watermark | **PASS** (Live Cloudflare signing pending credentials) |
| **PDF Access & SSRF** | Explicit Firebase Storage HTTPS allowlist (`403` on external hosts) + Bearer token entitlement check for `premium-materials/` (`401` unauthenticated) | **PASS** |
| **Payment Webhooks & Secrets** | HMAC-SHA256 verification + replay idempotency verified (`8/8` staging API tests) | **PENDING** owner rotation of previously exposed live Razorpay keys (`22_RAZORPAY_SECURITY_REMEDIATION.md`) |
| **Formal Exam Answer Secrecy** | UI strictly conceals answers/explanations until confirmed submission | **RESIDUAL NOTE:** Move formal mock scoring server-side (`/api/exam/submit`) in next phase to strip `correctAnswer` from client quiz payloads |
| **Secret Management** | Zero secrets committed in Stage 6; `.staging-credentials.local` gitignored | **PASS** |
