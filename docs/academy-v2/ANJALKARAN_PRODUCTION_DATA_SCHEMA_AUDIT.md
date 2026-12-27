# ANJALKARAN — PRODUCTION DATA SCHEMA AUDIT (C4)

**Project Audited (Read-Only):** `quizwiz-be479` (`2026-12-27`)  
**Total Collections Discovered:** `28` (zero PII exported).

| Collection | Live Count | Observed Schema Keys | Classification |
|---|---:|---|---|
| `users` | 1,592 | `city, completedMockBankTests, createdAt, email, examCategory, hasSeenReasoningUpdate, isPro, lastSeen, liveTestsTaken, mockTestUpdateSeenCount, name, proValidUntil, totalExamsTaken, uid` | **2 + 3:** Backward-compatible adaptation (`entitlements.ts`) + optional additive `academySchemaVersion`. |
| `bookInterestRequests` | 36 | `bookResponses, consent, contactStatus, createdAt, fullName, mobile, selectedBooks, selectedExams, updatedAt` | **1:** No migration required. |
| `mcqHistory` | 12,530 | `durationInSeconds, isMockTest, language, questionPaperId, questions, score, takenAt, topicId, topicTitle, totalQuestions, userAnswers, userId` | **1:** No migration required. |
| `generatedQuizzes` | 22,485 | `createdAt, dailyTestId, examCategory, isMockTest, language, mcqs, questionPaperId, timeLimit, topic, topicId` | **1:** No migration required. |
| `liveTestBank` | 111 | `content, examCategory, fileName, lastAppendedAt, lastModifiedAt, uploadedAt` | **1:** Preserved (Admin/server-only). |
| `liveTests` / `dailyTests` / `weeklyTests` | 14 / 54 / 8 | Test metadata + `questionPaperId` | **1:** No migration required. |
| `syllabusMCQs` / `topicMCQs` / `questionBank` | 105 / 50 / 29 | `content, fileName, topicId, uploadedAt` | **2 + 3:** Reconciled academic updates additive at cutover. |
| `studyMaterials` / `syllabusMaterials` | 27 / 86 | `content, fileName, fileType, topicId` (+ `_ta`/`_hi`) | **1:** Preserved. |
| `topics` / `categories` / `syllabi` / `videoClasses` | 355 / 218 / 4 / 6 | Curriculum & YouTube video metadata | **2:** Preserved alongside new `lessons` collection. |
| `reasoningBank` | 263 | Legacy image-based reasoning questions | **1:** Preserved read-only for historical attempts; new `reasoningV2` additive. |
| `feedback` / `mcq_reports` / `materialDownloads` / `qnaUsage` | 23 / 17 / 933 / 8 | User feedback, reports, downloads, Q&A logs | **1:** No migration required. |
| `freeClassRegistrations` / `notifications` | 496 / 164 | Legacy admin records | **1:** Admin-only (`firestore.rules`). |
| `aptiSolveLaunches` / `dailyVisits` / `downloadHistory` / `polls` | 288 / 35 / 286 / 1 | Legacy unreferenced analytics/polls | **1:** Default-denied (`allow read, write: if false;`). |
