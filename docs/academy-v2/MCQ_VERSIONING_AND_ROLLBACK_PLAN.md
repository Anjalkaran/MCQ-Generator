# PRODUCTION QUESTION VERSIONING & SAFE ROLLBACK PLAN

1. **Immutable Pre-Release Backup:** Export full production academic collections (`topicMCQs`, `syllabusMCQs`, `questionBank`, `liveTestBank`, `reasoningBank`) with SHA-256 manifest to private R2 archive before any release.
2. **Versioned Document History:** Store `questionVersions/{questionUid}/versions/{v}` containing `originalVersion`, `currentPublishedVersion`, `proposedVersion`, `changeReason`, `officialReference`, `verifiedBy`, and `releasedAt`.
3. **Historical Exam Protection:** Existing `mcqHistory` student attempts retain their original question/answer snapshot; historical scores are NEVER silently recalculated.
4. **Idempotent Batched Releases & Instant Rollback:** Apply updates in batches of ≤ 50 questions with lock guards and one-click rollback to prior version snapshot.
