# ANJALKARAN — MIGRATION DRY-RUN & REHEARSAL REPORT (C5)

**Rehearsal Script:** `scripts/verify-stage-c-migration-rehearsal.mjs`  
**Environment:** Firebase Firestore Emulator (`anjalkaran-migration-rehearsal`)  
**Result:** **ALL 9 SCENARIOS + IDEMPOTENCY + PROD GUARD PASS**

## Scenarios Verified
1. Existing free student (`isPro: false`, `proValidUntil: null`)
2. Existing legacy Pro student (`isPro: true`, `proValidUntil: 2027-06-01`, `subscribedCategory: POSTMAN`) — preserved untouched
3. Active Test Batch student (`examEntitlements.MTS.tier = TEST_BATCH`) — preserved untouched
4. Expired subscription student (`proValidUntil: 2025-01-01`)
5. Multiple examination entitlements (`MTS: COMPLETE`, `POSTMAN: TEST_BATCH`) — preserved untouched
6. Existing administrator (`admin@anjalkaran.com`)
7. New Academy 2.0 student (`academySchemaVersion: 2026.12.v1`) — skipped idempotently
8. Existing examination history (`mcqHistory/h1`) — count reconciled (`1 -> 1`)
9. Existing Book Interest registration (`bookInterestRequests/9876543210`) — count reconciled (`1 -> 1`)

- **Dry-Run:** `usersScanned: 7`, `usersAlreadyCompatible: 1`, `usersPlannedAdditiveUpdate: 6`, `usersUpdated: 0`, `configDocsSeeded: 1`.
- **Execution Run 1:** `usersUpdated: 6`, `errors: 0`.
- **Idempotent Run 2:** `usersAlreadyCompatible: 7`, `usersUpdated: 0`, `configDocsSeeded: 0`.
- **Production Safety Guard:** Verified `quizwiz-be479` execution without `--allow-prod-migration` throws `/Production migration on quizwiz-be479 is blocked/`.
