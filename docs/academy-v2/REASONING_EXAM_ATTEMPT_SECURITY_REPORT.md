# Anjalkaran Academy 2.0 — Formal Examination Attempt Security Report

## 1. Security Hardening Applied (`src/app/api/reasoning/`)
Upgraded both formal examination endpoints to eliminate unrestricted answer lookup and nested diagram leakage:

### A. Pre-Submission Paper & Attempt Creation (`GET /api/reasoning/exam-paper`)
- **Mandatory Firebase Auth:** Verifies `Authorization: Bearer <FirebaseIdToken>` via Firebase Admin SDK (`401 Unauthorized` when missing/invalid).
- **Nested Diagram Sanitization (`sanitizeDiagramForExam`):** Explicitly strips **`stepDeg`**, `showSolutionFrame`, `solutionD`, `showSolution`, `solutionCell`, `highlightSolution`, `solutionOppositePair`, and `highlightPair` from every `questionDiagram` before sending JSON to the client.
- **Per-Attempt Option Shuffling:** Cryptographically shuffles options (`A/B/C/D`) per question per attempt via `crypto.randomInt`, storing `answerKey[questionId].shuffledCorrectId` strictly server-side in `reasoningExamAttempts/{attemptId}`.
- **Attempt Binding:** Records `userId`, `questionIds[]`, `createdAt`, `expiresAt` (`30 min`), `submitted: false`.

### B. Atomic Server-Side Scoring (`POST /api/reasoning/exam-score`)
- **Mandatory Firebase Auth + Ownership Verification:** Rejects requests where `attempt.userId !== decoded.uid` (`403 Forbidden`).
- **Unassigned Question Rejection:** Strictly rejects any submitted `questionId` not present in `attempt.questionIds` (`400 Bad Request`), preventing unrestricted answer-oracle abuse.
- **Expiry Check:** Rejects submissions past `expiresAt` (`410 Gone`).
- **Atomic Single-Use Finalization:** Executes inside `db.runTransaction`; duplicate submission of an already-finalized `attemptId` is atomically rejected with `409 Conflict`.
- **Post-Submission-Only Solutions:** Reveals `correctOptionId`, `solutionDiagram`, `explanation`, `solutionSteps`, `shortcut`, `commonMistake`, and `incorrectOptionAnalysis` only after atomic scoring completes.

## 2. Scope Honesty Note
Server-side attempt binding and nested payload sanitization guarantee that an exam client cannot inspect answers or transformation hints (`stepDeg`) from the network payload prior to submission. As noted in the audit, students who have previously practiced questions from the public practice bank may recognise familiar patterns; formal examination secrecy is enforced at the API/attempt layer, not via claims of absolute memorization prevention.
