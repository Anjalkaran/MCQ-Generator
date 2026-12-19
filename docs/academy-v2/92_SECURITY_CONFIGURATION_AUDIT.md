# Stage 7 — Security & Configuration Audit

*Automated & source-code security audit on `academy-v2` (not an independent third-party security certification).*

| Control | Verification | Status |
|---|---|---|
| Environment Separation (`NEXT_PUBLIC_APP_ENV=staging`) | Basic Auth gate + `noindex` + `rzp_live_*` hard-block (`403 LIVE_KEY_FORBIDDEN_IN_STAGING`) | **PASS** |
| Firestore & Storage Security Rules | `20/20` emulator tests PASS (no student entitlement escalation, no forged payments) | **PASS** |
| Atomic 2-Device Limit | Concurrent 3-device race (`db.runTransaction`): `allowed=2, blocked=1` | **PASS** |
| Strict Subscription Entitlements | `Pro — Test Series` denied Premium video (`403 PREMIUM_VIDEO_REQUIRED`); `DRAFT` denied (`403 LESSON_UNPUBLISHED`) | **PASS** |
| Protected PDF Proxy & Admin Upload | SSRF allowlist (`403`), unauthenticated protected PDF (`401`), unauthenticated upload-url (`401`) | **PASS** |
| Server-Side Formal Exam Scoring | `/api/exam/submit` requires verified Firebase ID token (`401` unauthenticated) | **PASS** |
| Production Data / Credentials in Staging | Zero production PII or live secrets present in staging fixtures or Git | **PASS** |
| Live Cloudflare & Razorpay Cloud Verification | Pending owner credentials & cloud staging approval | **BLOCKED** |
