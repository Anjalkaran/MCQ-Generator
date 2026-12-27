# ANJALKARAN — PRODUCTION ACCESS CONTROL MATRIX

| Collection / Storage Path | Unauthenticated | Student (Owner) | Student (Cross-Account) | Admin | Server (Admin SDK) |
|---|---|---|---|---|---|
| `users/{uid}` | Deny | Read, Create (`isPro: false`), Update safe fields | Deny | Read, Write, Delete | Full |
| `users/{uid}/devices`, `bookmarks`, `studyPlanner`, `addresses` | Deny | Read, Write | Deny | Read, Write | Full |
| `payments/{id}`, `paymentOrders/{id}`, `bookOrders/{id}`, `reasoningExamAttempts/{id}` | Deny | Read own (`userId == uid`), Write Deny | Deny | Read, Write Deny (server-only) | Full |
| `paymentEvents`, `creditReservations`, `subscriptionAuditLogs`, `auditLogs`, `bookStockReservations`, `bookInventoryLogs` | Deny | Deny (except own `creditReservations` read) | Deny | Read, Write Deny | Full |
| `mcqHistory`, `examHistory`, `feedback`, `mcq_reports`, `mcqReports`, `qnaUsage`, `materialDownloads` | Deny | Read own, Create own (`userId == uid`), Update/Delete Deny | Deny | Read, Create, Update, Delete | Full |
| `bookmarks/{id}` | Deny | Read/Create/Update/Delete own | Deny | Full | Full |
| `generatedQuizzes/{id}` | Deny | Read, Create; Update/Delete Deny | Read, Create; Update/Delete Deny | Full | Full |
| `liveTestBank/{id}` (Formal Exam Keys) | Deny | Deny | Deny | Full | Full |
| `categories`, `topics`, `syllabi`, `videoClasses`, `lessons`, `studyMaterials`, `syllabusMaterials`, `syllabusMCQs`, `topicMCQs`, `weeklyTests`, `dailyTests`, `liveTests`, `questionBank`, `reasoningBank`, `reasoningV2`, `amendments`, `pyqPapers` | Deny | Read | Read | Full | Full |
| `examCycles`, `leaderboardSummaries`, `syllabusAvailability` | Deny | Read | Read | `examCycles` Write; summaries server-only | Full |
| `platformConfig`, `bookstoreConfig`, `bookCategories` | Read | Read | Read | Full | Full |
| `books/{id}` | Read if `PUBLISHED` / `COMING_SOON` / `OUT_OF_STOCK` | Same as Unauth | Same as Unauth | Full | Full |
| `bookInterestRequests/{mobile}`, `freeClassRegistrations`, `notifications`, `mcqAudit*`, `questionVersions`, `bookOffers` | Deny | Deny | Deny | Full | Full |
| Unknown collections (`/{document=**}`) | Deny | Deny | Deny | Deny | Full |
| Storage `/temp-materials/{uid}/{file}` | Deny | Read, Write, Delete own | Deny | Full | Full |
| Storage `/study-materials/**` | Deny | Read | Read | Full | Full |
| Storage `/premium-materials/**` & default `/**` | Deny | Deny | Deny | Full | Full |
