# Anjalkaran Academy 2.0 — Formal Examination Security & Payload Verification Report

## 1. Server-Side Formal Exam Architecture
To guarantee formal departmental mock examinations cannot be compromised via browser DevTools or network inspection:

1. **Pre-Submission Paper API (`GET /api/reasoning/exam-paper`):**
   - Source: [`src/app/api/reasoning/exam-paper/route.ts`](../../src/app/api/reasoning/exam-paper/route.ts)
   - Reads published questions from `reasoningV2` via Firebase Admin SDK (`Cache-Control: no-store`).
   - Enforces a **strict allowlist projection** (`ReasoningExamItemPublic`) containing ONLY: `id`, `topic`, `subtopic`, `difficulty`, `questionType`, `question`, `options`, `questionDiagram`, and `provenance`.
   - **Explicitly strips server-side:**
     - `correctOptionId`
     - `solutionDiagram`
     - `explanation`
     - `solutionSteps`
     - `shortcut`
     - `commonMistake`
     - `incorrectOptionAnalysis`
     - `independentProof`
     - `generatorFamily`

2. **Post-Submission Server-Side Scoring API (`POST /api/reasoning/exam-score`):**
   - Source: [`src/app/api/reasoning/exam-score/route.ts`](../../src/app/api/reasoning/exam-score/route.ts)
   - Accepts `{ answers: Record<questionId, 'A'|'B'|'C'|'D'> }`.
   - Evaluates answers **strictly server-side** against authoritative `reasoningV2` documents using stable option identifiers (`A/B/C/D`).
   - Returns `{ scoredServerSide: true, score, total, accuracyPct, breakdown }` revealing `correctOptionId`, `solutionDiagram`, `explanation`, `solutionSteps`, `shortcut`, and `incorrectOptionAnalysis` **only after submission**.

## 2. Historical Attempt & Production Isolation
- Legacy `reasoningBank` (263 base64 PNG records) remains archived and preserved read-only in production (`quizwiz-be479`) so historical student exam attempts render without breakage.
- New formal reasoning papers draw exclusively from `reasoningV2` (`1,000` verified questions).
