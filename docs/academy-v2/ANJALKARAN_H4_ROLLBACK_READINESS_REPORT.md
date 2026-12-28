# ANJALKARAN — H4 ROLLBACK READINESS REPORT

**Date:** 28 December 2026
**Live Revision:** `anjalkaran-new-build-2026-12-28-003` (`296b4066`)

---

## 1. Instant Non-Destructive Rollback Options

1. **Feature-Flag Rollback (Zero Data Loss):** Revert `academyV2PublicEnabled: false` in `src/lib/cutover/pilot-gate.ts` (or set `appConfig/cutoverFlags.academyV2PublicEnabled: false`). Restores pilot-only gating without touching student activity, quiz history, or Pro entitlements.
2. **Traffic Rollback to Smoke-Tested Pre-Activation Revision (`academyV2PublicEnabled: false`):**
   ```powershell
   gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-28-002=100 --region=us-east4 --project=quizwiz-be479
   ```
3. **Traffic Rollback to Pre-H4 Revision (`prod-pre-h4-20261228` / `308a9ffc`):**
   ```powershell
   gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-27-008=100 --region=us-east4 --project=quizwiz-be479
   ```
4. **Certified Firestore Backup (Disaster-Only):** `gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228` (`1.24 GB`, `41,847` docs).
