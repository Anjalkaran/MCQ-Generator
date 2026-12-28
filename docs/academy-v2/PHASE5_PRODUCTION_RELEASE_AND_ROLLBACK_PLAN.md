# Phase 5 — Production Release & Rollback Plan (Gated)

> **Current Status:** Production (`quizwiz-be479`) is **100% UNTOUCHED**. Controlled Autopilot remains **DISABLED**. No merge to `master` and no production writes have occurred.

## 1. Staged Release Sequence (Only After Explicit Owner Approval)
1. **Owner Review in Cloud Staging (`anjalkaran-staging`):** Review verified corrections (`mcqAuditCorrections`), generated `MODEL_QUESTION`s (`mcqAuditGenerated`), and the academic exception queue in `Admin → Assessments → Question Bank → AI Audit & Updates`.
2. **Pre-Release Production Snapshot:** Take a full timestamped read-only Firestore export of `quizwiz-be479` (`topicMCQs`, `syllabusMCQs`, `questionBank`, `liveTestBank`) to versioned backup storage with SHA-256 manifest.
3. **Immutable Version History:** Before updating any production document, write its exact pre-change snapshot into `questionVersions/{docId}_v{n}`.
4. **Non-Destructive Patching:**
   - Never delete duplicate production records (preserves all historical `mcqHistory` / `examHistory` references).
   - Never overwrite historical PYQ question wording; attach additive `currentRuleNote` and `officialCitation` fields.
   - Insert approved `MODEL_QUESTION`s with explicit `provenance: "MODEL_QUESTION"` metadata.
5. **Post-Release Smoke Verification:** Verify student quiz load, historical attempt rendering, and explanation display.

## 2. Instant Rollback Procedure
- Every production patch carries a `releaseBatchId`.
- Executing the rollback script restores each touched document from its immutable `questionVersions` pre-change snapshot and archives any newly added `releaseBatchId` documents in under 60 seconds with zero impact on student progress or payments.
