# ANJALKARAN — PRODUCTION CUTOVER REHEARSAL (E10)

**Target Production Project:** `quizwiz-be479` (`master` `308a9ffc`, `release/book-request-prod` `78371b69`)  
**Rehearsal Status:** **Rehearsed & Verified in Isolated Emulator/Staging** (No production migration or deployment executed).

## 10-Step Rehearsal Checklist
1. **Pre-Release Baseline Capture:** Verified `master` (`308a9ffc`), `prod-pre-book-request-20261226`, `release/book-request-prod` (`78371b69`), and active rulesets (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, `d42d5055-0ac2-4644-b54e-751ce16fe9cb`).
2. **Backup Verification:** `gcloud firestore export` procedure documented (`ANJALKARAN_BACKUP_AND_RECOVERY_PLAN.md`, `< $0.05` per full export of ~39,000 docs).
3. **Migration Dry-Run & Rehearsal:** `scripts/verify-stage-c-migration-rehearsal.mjs` **PASS** across all `9` student/data scenarios, preserving `uid`, `isPro`, `proValidUntil`, `subscribedCategory`, `examEntitlements`, `mcqHistory`, and `bookInterestRequests`.
4. **Schema Compatibility:** All `28` live `quizwiz-be479` collections audited read-only (`ANJALKARAN_PRODUCTION_DATA_SCHEMA_AUDIT.md`).
5. **Rules Compatibility:** `61/61` emulator security tests PASS with legacy `createUserProfile` (`isPro: false`, `proValidUntil: null`) compatibility verified.
6. **Staging Deployment Rehearsal:** `anjalkaran-staging-web-00033-gtf` (`web:v33`) + `firestore.rules` deployed cleanly.
7. **Post-Deployment Reconciliation:** `scripts/migrate-prod-to-academy-v2.ts` reports `usersScanned`, `usersAlreadyCompatible`, `usersUpdated`, `bookInterestPreserved`, `examHistoryPreserved` with `errors: []`.
8. **Smoke Tests:** Staging `401` Basic Auth + `noindex`, Test Batch Razorpay orders (`200`), and `403 COMPLETE_COURSE_COMING_SOON` verified.
9. **Rollback Rehearsal:** Pre-cutover Git tag `prod-pre-academy-v2-<date>` + `npx firebase apphosting:rollouts:create anjalkaran-new --git-commit <tag> --project quizwiz-be479 --force`.
10. **Secure Forward-Fix Policy:** Never restore permissive rules; apply targeted ruleset/code forward-fixes validated in emulator.
