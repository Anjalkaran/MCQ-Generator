# ANJALKARAN — STAGE H5 AUTHENTICATED FUNCTIONAL UAT

**Date:** 29 December 2026 (IST) / `2026-12-28T18:33Z`
**Production Revision:** `anjalkaran-new-build-2026-12-28-003` (`296b4066`)

---

## 1. Evidence Classification (Browser vs Automated vs Pending)

| # | Journey / Check | Evidence Type | Observed Result |
|---|---|---|---|
| 1 | Ordinary Free Student (`subasrishanmugasundaram@gmail.com`) Google Sign-In, Dashboard, Admin Denial, Pilot Video Denial | **Owner Normal Chrome Browser + Server-Side Auth/Firestore** | **PASS** (`uid: p69FdfIxfkZgLKfEEgCMf0UnU7k1`, `isAdmin: false`, `isPro: false`, `pilotLessonAllowedWhenPublicTrue: false`) |
| 2 | Authorized Pilot / Admin (`shanmugasundaram.tsm@gmail.com`) Dashboard, Syllabus, Video Classes, Admin Panel | **Authenticated Browser + Server-Side** | **PASS** (`anjalkaran-new-build-2026-12-27-008`, `0.0696 GB / 10 GB` R2, `A-EP001` & `B-MATH-EP002` pilot-only) |
| 3 | Unauthenticated `/api/cutover/pilot-status` & `/api/video/playback-token` | **Live Production HTTP** | **PASS (`HTTP 401`)** |
| 4 | Existing Pro Student (`101` users) & MCQ Quiz Submission / History / Leaderboard | **Firestore Reconciliation + Unit/Emulator Suites** | **PASS** (`101` Pro users, `12,531` `mcqHistory`, `22,489` `generatedQuizzes` preserved; `4/4` leaderboard & `8/8` entitlement tests PASS). *Live browser walkthrough by an ordinary Pro student account pending owner-assisted normal-browser session.* |
| 5 | Continuous 10-min Signed Video URL Renewal | **`DEFERRED_TO_CLASSROOM_ACTIVATION_GATE`** | Deferred per Stage H4.1; mandatory before classroom video launch. |
