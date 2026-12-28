# Stage 6 — Real Content Integration, Cloud Staging & Pre-Production Acceptance Plan

- **Baseline Branch:** `academy-v2`
- **Stage 5 Locked Commit:** `2a7ea00e5d50e17ec3d3241d7e65618bd3c79b06`
- **Stage 6 Verified Build ID:** `8a0tJOF0QZoi5DA8sUD1P`
- **Production Status:** **UNTOUCHED** (No merge to `master`, no production deploy, no live pricing/payment changes)

## Objectives & Execution Status
| Workstream | Scope | Status |
|---|---|---|
| BRAG Studio `A-EP001` Audit & Schema | Inspect `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\A-EP001`, build v2.0 schema & validator | **PASS** (Imported as **DRAFT**; owner approval pending) |
| Simplified Admin Bulk Import | Direct JSON upload, human-readable Course/Topic/UpdateKind selectors, blocking vs warning report, idempotent DRAFT import | **PASS** |
| Protected Video Infrastructure | Server-side `/api/video/upload-url` (Cloudflare Stream Direct Creator Upload) + hardened `/api/video/playback-token` | **PASS (API/Staging)** / **PENDING (Live Cloudflare Credentials)** |
| Entitlement & Device Security | Strict `Pro — Test Series` video exclusion, DRAFT blocking, server-side 2-device limit, protected PDF proxy auth | **PASS (10/10 Direct API Checks)** |
| Razorpay Test-Mode Readiness | Existing ₹99/₹199 Pro preserved; Premium tiers DRAFT; webhook HMAC + idempotency verified in staging | **PASS (Emulator)** / **PENDING (Live Test-Mode Keys)** |
| Dedicated Cloud Staging (`anjalkaran-staging`) | Full setup guide, isolation guardrails, env var matrix, owner approval gate | **READY FOR OWNER APPROVAL** |
| Data Migration & Rollback Plan | Non-destructive schema mapping, backup/restore/rollback runbook | **READY (Not Executed on Prod)** |
