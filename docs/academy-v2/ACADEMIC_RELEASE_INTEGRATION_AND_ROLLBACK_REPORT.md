# Academic Release Integration & Staging Rollback Report

## 1. Versioned Release Integration Architecture
- **Staging Release Registry:** `anjalkaran-staging/academicReleases/{releaseId}`
- **Supported Student Modules:** Topic-wise MCQs, Syllabus-wise Tests, Daily Practice, Weekly Tests, Mock Examinations, and Custom Tests.
- **Production Safety:** Existing production question IDs (`10,954` canonical) and historical student attempts remain immutable; new `MODEL_QUESTION`s and corrections promote via explicit `releaseId` tagging (`DRAFT` → `PUBLISHED_STAGING` → `ROLLED_BACK` / `PUBLISHED_PROD`).

## 2. Live Staging Promotion, Selection & Rollback Verification
| Step | Action | Observed Result |
|---|---|---|
| 1. Promote | Tagged `10` verified `MODEL_QUESTION`s + `2` corrections under `rel-v12-staging-demo` | **10 / 10** transitioned to `PUBLISHED_STAGING` |
| 2. Select | Queried `anjalkaran-staging/mcqAuditGenerated` for active release items | **10 / 10** selectable across target modules |
| 3. Rollback | Executed rollback of `rel-v12-staging-demo` back to `DRAFT` | **10 / 10** reverted to `DRAFT`; `0` orphaned `PUBLISHED_STAGING` |
| 4. Quarantine | Marked `2` unverified numerical-limit items as `QUARANTINED` | Excluded from active `1448` accepted queue |
