# ANJALKARAN — STAGE F REGRESSION REPORT

**Date:** 27 December 2026
**Branch:** `stage-f/cutover-prep`
**Baseline:** `stage-e/release-candidate` (`a2c46749`, tag `stage-f-baseline-a2c46749`)

---

## 1. Strict TypeScript, Lint & Production Build Verification (`task-5748`)

| Check | Command | Exit Code | Outcome |
|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | `0` | **PASS** (0 errors) |
| ESLint | `npm run lint` | `0` | **PASS** (0 errors; pre-existing hook/img warnings only) |
| Next.js Production Build | `npm run build` | `0` | **PASS** (strict build with PWA service worker generated) |

---

## 2. Unit & Regression Test Suites (`task-5748` — 36/36 PASS)

| Script | Scope | Passed | Failed |
|---|---|---|---|
| `scripts/verify-book-interest-validation.ts` | Book Interest validation & normalization | 4/4 | 0 |
| `scripts/mcq-audit/37-verify-pricing-and-entitlements.ts` | 14 packages, IP block, cycle isolation, legacy Pro | 8/8 | 0 |
| `scripts/mcq-audit/39-verify-upgrades-and-receipts.ts` | 7 standard upgrades, combined credit, PDF receipts | 3/3 | 0 |
| `scripts/mcq-audit/42-verify-leaderboard-unit.ts` | IST boundaries, anti-farming, tie-break, privacy alias | 4/4 | 0 |
| `scripts/mcq-audit/45-verify-topic-availability-regression.ts` | Topic availability, fallback, no-leakage, cache invalidation | 17/17 | 0 |
| **Total Unit & Regression** | — | **36/36** | **0** |

---

## 3. Security Emulator, Commercial & Migration Suites (`task-5749`)

| Script | Scope | Result |
|---|---|---|
| `node scripts/verify-stage-b1-security-emulator.mjs` | Firestore & Storage baseline security | **41/41 PASS** |
| `node scripts/verify-stage-e-security-expanded.mjs` | Expanded commercial, cutover, & rules security | **20/20 PASS** |
| `npx tsx scripts/verify-stage-d-commercial-workflows.ts` | India Post shipping/COD, notifications, tax/refunds | **ALL CHECKS PASS** |
| `node scripts/verify-stage-c-migration-rehearsal.mjs` | 9 migration scenarios + idempotency + prod guard | **ALL PASS** |

---

## 4. Production Preservation Confirmation

- Production Firebase project `quizwiz-be479` was **NOT modified** during Stage F preparation.
- Production `master` (`308a9ffc`) and `hotfix/book-interest-mobile` (`36725aa3` live on `anjalkaran-new`) remain intact.
- Hardened production Firestore (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`) and Storage (`d42d5055-0ac2-4644-b54e-751ce16fe9cb`) rulesets remain untouched.
