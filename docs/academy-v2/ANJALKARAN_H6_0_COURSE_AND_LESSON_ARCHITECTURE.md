# ANJALKARAN — STAGE H6.0 COURSE AND LESSON ARCHITECTURE

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Hierarchical Organization Supported (`AcademyLesson` / `types-v2.ts`)

- **Examination Categories:** `MTS`, `POSTMAN`, `PA` prioritized; `IP` remains `DEFERRED_BY_OWNER`.
- **Course / Paper / Subject / Chapter:** `examCategories[]`, `subjectName`, `topicId`, `topicName`, `episodeId`, and `variants[lang].chapters[]` (`id`, `label`, `seconds`).
- **Multilingual Variants:** Independent `English`, `Tamil`, `Hindi` variant objects per lesson (`provider`, `providerAssetId`, `lowDataAssetId`, `subtitleObjectKey`, `durationSeconds`, `status`).
- **Lifecycle & Access States:** `DRAFT`, `PUBLISHED`, `ARCHIVED` + `isInternalPilot` (`pilot-a-ep001`, `pilot-b-math-ep002`) + `accessTier` (`free` preview vs `premium` entitled).

---

## 2. Learning Reinforcement Integration

- Lessons bind via `topicId` and `examCategories` to existing `syllabusMCQs`, topic-wise practice MCQs, PYQ references, bookmarks (`/dashboard/bookmarks`), and study materials (`/dashboard/study-material`) without creating duplicate question banks or paid AI workflows.
