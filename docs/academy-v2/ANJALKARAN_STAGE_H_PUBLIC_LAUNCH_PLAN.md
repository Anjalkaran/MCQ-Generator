# ANJALKARAN — STAGE H PUBLIC LAUNCH & OPERATIONAL READINESS PLAN

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`

---

## 1. Operational Readiness Controls

1. **Production Health Monitoring:** App Hosting Cloud Run health checks, HTTP `5xx` & latency alerts on `quizwiz-be479`.
2. **Video Playback Error Monitoring:** Client/API telemetry for `/api/video/playback-token` failures, `403`/`416` Range errors, and R2 signed URL expiry retries.
3. **Storage Consumption Dashboard:** Admin Storage Management panel backed by `/api/video/storage-usage` (`evaluateR2StorageWarnings` at `7 GB`, `9 GB`, `10 GB`).
4. **Dual Expenditure Monitoring:**
   - Google Cloud Billing Budget `eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f` (`425 INR` / `~$5.00 USD`, `50%/80%/100%` alerts) for GCP/Secret Manager.
   - Cloudflare Billing Notification (`$5.00 USD/month`) for R2 storage & operations.
5. **Backup & Restoration:** Pre-cutover Git tag (`prod-pre-academy-v2-<date>`), Firestore managed export before any migration, and `anjalkaran-new` App Hosting rollout history.
6. **Feature-Flag Rollback:** Instant rollback via `DEFAULT_CUTOVER_FLAGS` (`academyV2PublicEnabled: false`) in `src/lib/cutover/pilot-gate.ts` or App Hosting previous revision rollback.
7. **Incident Response, Feedback & Issue Tracking:** Admin Feedback module (`/dashboard/feedback`), Question Reports, and GitHub Issues defect triage workflow.

---

## 2. Stage H Public Launch Entry Gates (All Mandatory)

Stage H public launch **cannot start** until all Stage G gates are closed:
1. **Completed:** `anjalkaran-videos-prod` (`WEUR`) **9/9 PASS**, `7/7` SHA-256 integrity verified, `r2ProdBucketReady: true`, and `6/6` runtime `R2_*` secrets bound.
2. **Completed (Technical) / Pending Owner Sign-Off:** Internal pilot deployed (`anjalkaran-new-build-2026-12-27-007`), `A-EP001` & `B-MATH-EP002` private playback UAT verified; awaiting **Stage G Final Owner Acceptance** and decision on `A-EP001`/`B-MATH-EP002` content approval.
3. **Pending Owner Approval:** Production data migration (`scripts/migrate-prod-to-academy-v2.ts`) after fresh Firestore backup.
4. **Pending Owner Approval:** Explicit authorization to flip `academyV2PublicEnabled: true` and (separately) any commercial service activations from `ANJALKARAN_COMMERCIAL_READINESS_CHECKLIST.md`.
