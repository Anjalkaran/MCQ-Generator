# Stage 8 — Server-Authoritative Formal Examination Security Report

- **Local Staging Emulator Verification:** `PASS — LOCAL` (`6/6` checks in `scripts/verify-stage8.mjs`)
- **Live Cloud Staging Verification:** `NOT TESTED` (blocked until `anjalkaran-staging` is deployed)

## Verified Controls (`src/app/api/exam/start/route.ts` & `src/app/api/exam/submit/route.ts`)
| # | Security Control | Test Assertion | Actual Result | Status |
|---|---|---|---|---|
| 1 | Authentication Guard | Unauthenticated `/api/exam/start` | `HTTP 401` | `PASS — LOCAL` |
| 2 | Course Entitlement Guard | Free student starting Formal Mock Exam | `HTTP 403 ENTITLEMENT_REQUIRED` | `PASS — LOCAL` |
| 3 | Zero Answer Key Exposure | Active Pro student `/api/exam/start` payload | `answerKeysStripped: true`; `0` `correctAnswer`/`solution` fields in response | `PASS — LOCAL` |
| 4 | Concurrent Double-Submit Race | 2 simultaneous `Promise.all` `/api/exam/submit` calls | `1 × HTTP 200`, `1 × HTTP 409 DUPLICATE_SUBMISSION` | `PASS — LOCAL` |
| 5 | Question/Option Tampering Guard | Submitted invalid option `'TAMPERED_INJECTED_OPTION'` + extra index `'99'` | `tamperedOptionRejected: true`, exact server score `2/3` | `PASS — LOCAL` |
| 6 | Attempt-Limit Enforcement | Restarting submitted formal exam via `/api/exam/start` | `HTTP 409 ATTEMPT_LIMIT_REACHED` | `PASS — LOCAL` |
