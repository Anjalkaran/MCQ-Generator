# ANJALKARAN — POST-MIGRATION DATA RECONCILIATION

**Date:** 28 December 2026
**Project:** `quizwiz-be479`

---

## 1. Before-and-After Reconciliation Table

| Record / Metric | Pre-Migration (`task-6434`) | Post-Migration (`task-6495`) | Delta / Status |
|---|---:|---:|---|
| Total `users` | `1,593` | `1,593` | `0` (`1,593` `academySchemaVersion: "2026.12.v1"`) |
| `isPro == true` users | `101` | `101` | **`0` — 100% Pro entitlements preserved** |
| `bookInterestRequests` | `45` | `45` | **`0` — 100% preserved** |
| `mcqHistory` | `12,531` | `12,531` | **`0` — 100% preserved** |
| `generatedQuizzes` | `22,489` | `22,489` | **`0` — 100% preserved** |
| `lessons` (Pilot) | `2` | `2` | **`0` — both private pilot lessons intact** |
| `platformConfig/launchControls` | `exists: false` | `exists: true` | Seeded (`completeCourse: COMING_SOON`, `bookSales: COMING_SOON`, `testBatch: OPEN`, `bookInterest: OPEN`) |

---

## 2. Post-Migration Idempotency Verification (`dryRerun`)

Re-ran `runAdditiveMigration` in dry-run mode immediately after migration:
- `usersScanned: 1593` | `usersAlreadyCompatible: 1593` | `usersPlannedAdditiveUpdate: 0` | `usersUpdated: 0` | `configDocsSeeded: 0` | `errors: []`.
