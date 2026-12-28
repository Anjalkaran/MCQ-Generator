# ANJALKARAN — H3 DEPLOYMENT & ROLLBACK RUNBOOK

**Date:** 28 December 2026
**Target Backend:** `anjalkaran-new` (`quizwiz-be479`, `us-east4`)

---

## 1. Controlled Go-Live Sequence (Only After Final Owner Approval)

1. Flip `academyV2PublicEnabled: true` in `src/lib/cutover/pilot-gate.ts` (keeping `pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com']` so `A-EP001`/`B-MATH-EP002` stay pilot-only, and `platformConfig/launchControls` keeping `completeCourse` & `bookSales` as `COMING_SOON`).
2. Tag pre-cutover `master`: `git tag prod-pre-h3-20261228 308a9ffcbd3c858cc77e77d8e253015ee08735c8`.
3. Fast-forward/merge `stage-h1/launch-prep` into `master` and deploy `anjalkaran-new`:
   ```powershell
   npx firebase apphosting:rollouts:create --git-branch master --force anjalkaran-new --project quizwiz-be479
   ```
4. Verify `/`, `/book-request`, `/dashboard/syllabus`, `/api/syllabus/availability`, and `403 PILOT_CONTENT_RESTRICTED` for non-pilot calls to `pilot-a-ep001` / `pilot-b-math-ep002`.

---

## 2. Instant Feature-Flag & Revision Rollback

- **Feature-Flag Rollback (Zero Data Loss):** Setting `academyV2PublicEnabled: false` restores pilot-only gating immediately without touching or deleting any student activity, quiz history, or Pro entitlements.
- **Traffic Rollback:**
  ```powershell
  gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-27-008=100 --region=us-east4 --project=quizwiz-be479
  ```
- **Monitoring Thresholds:** Roll back immediately if HTTP `5xx` rate > `1%`, auth/login failures spike, or any `isPro` / `bookInterest` regression is observed.
