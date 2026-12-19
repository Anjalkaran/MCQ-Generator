# Stage 7 — Practice Mode & Formal Mock Exam Acceptance

- **Status:** **PASS (Local Staging Emulator)**

## Verified Modes
- **Practice Mode:** Immediate answer feedback, detailed EN/HI/TA explanations, bookmarking, mistake tracking, and honest `MODEL_QUESTION` provenance (never advertised as `VERIFIED_PYQ` without verified exam evidence).
- **Formal Mock Exam:** Countdown timer inside viewport, zero answer/explanation disclosure before submission, free answer modification, `Mark for Review`, `Clear Response`, `Question Navigator`, `beforeunload` exit confirmation, and `Confirm Submit` dialog (`Stage 5` & `Stage 6`).
- **New Stage 7 Server-Side Scoring API (`src/app/api/exam/submit/route.ts`):** Added authoritative server-side scoring endpoint guarded by Firebase Admin `verifyIdToken()` (`401` unauthenticated verified in `verify-stage7.mjs`), laying the foundation to strip `correctAnswer` from client quiz payloads for high-stakes live exams.
- **Reuse Disclosure:** `A-EP001` Q01–Q20 are intentionally shared between the masterclass and the Topic Mock Test; the platform does not claim these 20 topic questions are unseen.
