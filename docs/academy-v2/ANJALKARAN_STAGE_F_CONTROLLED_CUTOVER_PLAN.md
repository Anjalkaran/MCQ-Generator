# ANJALKARAN — STAGE F CONTROLLED CUTOVER & ROLLBACK PLAN (F5)

**Current Production Baseline:** `master` (`308a9ffc`), `hotfix/book-interest-mobile` (`36725aa3`), Firestore `7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, Storage `d42d5055-0ac2-4644-b54e-751ce16fe9cb`.  
**Proposed Release Branch:** `stage-f/cutover-prep` (`src/lib/cutover/pilot-gate.ts` + `platformConfig/launchControls`).

---

## 1. Feature-Flagged Cutover Sequence (Execute Only After Stage F Gate Approval)
1. **Pre-Cutover Backup:** Tag `master` with `prod-pre-academy-v2-<YYYYMMDD>` and run `gcloud firestore export gs://<approved-bucket>/pre-academy-v2-<timestamp> --project quizwiz-be479`.
2. **Feature-Flag Initialization (Internal Pilot First):** Set `platformConfig/cutoverFlags` with `academyV2PublicEnabled: false`, `pilotAllowlistEmails: [<owner/internal emails>]`, and keep `platformConfig/launchControls` (`Complete Course: COMING_SOON`, `Printed Book Sales: COMING_SOON`, `Test Batch: OPEN`, `Book Interest: OPEN`).
3. **Additive Data Migration:** Run `npx tsx scripts/migrate-prod-to-academy-v2.ts --project quizwiz-be479 --execute --confirm-execute --allow-prod-migration` (reconcile `usersScanned`, `usersUpdated`, `bookInterestPreserved`, `examHistoryPreserved`).
4. **Controlled Deployment:** Deploy `stage-f/cutover-prep` to `anjalkaran-new` (`quizwiz-be479`) and verify internal pilot accounts before toggling `academyV2PublicEnabled: true`.
5. **Rollback Procedure:**
   - Instant app rollback: `npx firebase apphosting:rollouts:create anjalkaran-new --git-commit 36725aa30114cc8db52be59c77aedd79cfad7f15 --project quizwiz-be479 --force`.
   - **Never restore historical permissive Firestore/Storage rules.** Apply targeted forward-fixes if needed.
6. **Estimated Operational Costs:** App Hosting / Cloud Run (scale-to-zero / standard traffic) + R2 (`$0.00–$1.97/month`, `$5.00/month` budget) + Secret Manager (`$0.00–$0.30/month`).
