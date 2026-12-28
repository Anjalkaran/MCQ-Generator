# Stage 7 — Execution Plan (Dedicated Cloud Staging, Real Video & Payment Test-Mode)

- **Baseline:** `academy-v2` @ `fa1bd182` (Stage 6 Build `8a0tJOF0QZoi5DA8sUD1P`)
- **Stage 7 Verified Local Build:** 55/55 routes (added `/api/exam/submit`, atomic 2-device transaction, staging `rzp_live_*` key guard)
- **Production Status:** **UNTOUCHED**

## Stage 7 Status Overview
| Track | Classification | Notes |
|---|---|---|
| Per-Language `A-EP001` Chapter Timestamps (EN/HI/TA) + SHA-256 Checksums | **PASS** | Extracted from final expanded `.srt`s (`1820s` EN, `1726s` HI, `1621s` TA); `0` unmapped timestamp warnings |
| Atomic Concurrent 2-Device Limit (`db.runTransaction`) | **PASS** | Simultaneous 3-device race: `allowed=2, blocked=1` (`DEVICE_LIMIT_EXCEEDED`) |
| Server-Side Formal Exam Scoring API (`/api/exam/submit`) | **PASS** | Authoritative server-side scoring route added & auth-guarded (`401` unauthenticated) |
| Staging `rzp_live_*` Key Guardrail | **PASS** | `/api/payment/create-order` rejects `rzp_live_*` in staging (`403 LIVE_KEY_FORBIDDEN_IN_STAGING`) |
| Staging Backup, Delete & Content Version Restore Rehearsal | **PASS** | Synthetic snapshot exported, deleted, and restored (`pre=2, mid=1, restored=2`) |
| Dedicated Cloud Staging (`anjalkaran-staging`) | **BLOCKED** | Firebase CLI token expired (`firebase login --reauth` required) + owner billing approval required |
| Live Cloudflare Stream Upload & Playback | **BLOCKED** | Owner Cloudflare Stream credentials not yet provisioned |
| Real Razorpay Test-Mode Interactive Checkout | **BLOCKED** | Owner `rzp_test_*` keys & staging webhook secret not yet provisioned |
| Production Razorpay Credential Rotation | **PENDING** | Requires separate owner authorization outside Stage 7 staging scope |
| `A-EP001` Live Publication | **PENDING** | Strictly preserved as `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`) |
