# Stage 6 — Non-Destructive Data Migration & Rollback Plan

- **Execution Status:** **DOCUMENTED ONLY — NOT EXECUTED ON PRODUCTION**

## 1. Collection Impact Assessment
| Collection | Existing Prod | Stage 6 Academy 2.0 Impact | Compatibility |
|---|---|---|---|
| `users` | Live | Additive optional fields only (`preferredLanguage`, `planTier`, `lastSeenUpdateTimestamp`); existing `isPro`, `proValidUntil`, `subscribedCategory`, `examCategory`, `totalExamsTaken` preserved 100% | **Non-breaking** |
| `users/{uid}/devices` | New subcollection | Tracks up to 2 active devices for Premium video | **Additive** |
| `payments` & `paymentEvents` | Live / Additive | Server-side ledger & webhook idempotency records | **Non-breaking** |
| `lessons` | New collection | Versioned Academy 2.0 trilingual lessons (`DRAFT`/`PUBLISHED`/`ARCHIVED`) | **Additive** |
| `videoClasses` | Live | Preserved unchanged as Free Demonstration Classes | **Non-breaking** |
| `studyMaterials`, `syllabusMaterials`, `syllabusMCQs`, `mcqHistory`, `examHistory` | Live | Preserved unchanged; new `A-EP001` imports use stable IDs (`mcq-a-ep001`) as `DRAFT` | **Non-breaking** |
| `auditLogs` | New collection | Server-side Admin SDK writes only (`allow write: if false` in rules) | **Additive** |

## 2. Backup, Dry-Run & Rollback Procedure (Pre-Production)
1. **Backup:** Export full production Firestore to a dedicated GCS backup bucket (`gcloud firestore export gs://<prod-backup-bucket>/pre-v2-<date>`) and verify export metadata.
2. **Restore Rehearsal:** Import snapshot into an isolated scratch project to verify restore integrity before touching production.
3. **Rule Deployment Order:** Deploy application code first (compatible with both old and new schemas), verify live smoke tests, then deploy audited `firestore.rules.v2.draft` and `storage.rules.v2.draft`.
4. **Instant Rollback:** Revert App Hosting rollout to previous verified production revision and redeploy prior `firestore.rules` / `storage.rules` if any regression appears. Zero destructive schema migrations are required.
