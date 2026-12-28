# ANJALKARAN — STAGE D INTEGRATION TEST RESULTS (D8)

**Branch:** `stage-d/commercial-integration`

| Suite | Result | Scope Covered |
|---|---|---|
| `scripts/verify-stage-d-commercial-workflows.ts` | **PASS** | PIN serviceability, `codr_cod`/`CODVALUE` payload & bounds, `AWAITING_INDIA_POST_CONFIRMATION` live guard, idempotent sandbox booking, 11-state machine & unknown event handling, manual fallback, EN/TA/HI notifications, WhatsApp consent & dedup, configurable GST/CGST+SGST/IGST & accountant gate, sequential invoice numbering. |
| `scripts/verify-stage-b1-security-emulator.mjs` | **41 / 41 PASS** | Auth/Firestore/Storage least-privilege rules across 9 roles (including new Stage D collections). |
| `scripts/verify-stage-c-migration-rehearsal.mjs` | **PASS** | 9 student/data scenarios + idempotency + production guard. |
| Existing 36 Unit/Regression Tests (`book-interest`, `37`, `39`, `42`, `45`) | **36 / 36 PASS** | Book interest validation, 14 packages, 7 upgrades + receipts, leaderboard, topic availability. |
| `npx tsc --noEmit` & `npm run lint` & `npm run build` | **PASS (`0` errors)** | Strict TypeScript, ESLint, and Next.js production build. |
