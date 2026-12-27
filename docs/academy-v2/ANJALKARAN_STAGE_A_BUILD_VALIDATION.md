# ANJALKARAN — STAGE A BUILD & VALIDATION REPORT

## 1. TypeScript (`npx tsc --noEmit`)

- **Baseline on `stage-a/stabilisation` (`9e1e3ae7`):** Exit code `2`, `96` output lines (`~67` errors across `src/` and `scripts/mcq-audit/`).
- **Baseline on `release/book-request-prod` (`78371b69`, audited in detached worktree):** Exit code `2`, `75` output lines (pre-existing errors in `generate-mock-test.ts`, `search/page.tsx`, `reasoning-bank-management.tsx`, `syllabus-management.tsx`, `video-class-management.tsx`, `topic-hub-modal.tsx`, `create-mcq-form.tsx`, plus `src/app/api/book-request/route.ts` and `src/app/book-request/page.tsx`).
- **After Stage A Fixes (`stage-a/stabilisation`):** Exit code **`0`** (`0` errors).

## 2. ESLint (`npm run lint`)

- **Baseline:** Interactive setup prompt (no `.eslintrc.json`, `eslint` not installed in `devDependencies`).
- **After Stage A Setup & Fixes:** Added `.eslintrc.json` (`next/core-web-vitals`) and installed `eslint@^8` + `eslint-config-next@15.0.7`. Fixed `3` `react-hooks/rules-of-hooks` errors (`syllabus-explorer.tsx`), `2` `@next/next/no-html-link-for-pages` errors (`bookmarks/page.tsx`, `privacy/page.tsx`), and `57` `react/no-unescaped-entities` errors.
- **Final ESLint Result:** Exit code **`0`** (`0` errors).
- **Remaining Unavoidable/Pre-Existing Warnings (24):** `19` `react-hooks/exhaustive-deps` warnings and `5` `@next/next/no-img-element` warnings (preserved untouched to avoid altering hook behaviour outside Stage A scope).

## 3. Production Build (`npm run build`)

- Removed `typescript: { ignoreBuildErrors: true }` and `eslint: { ignoreDuringBuilds: true }` from `next.config.js`.
- **Result:** Exit code **`0`** — `Linting and checking validity of types` passed; all static and dynamic routes compiled cleanly.

## 4. Regression Verification Results (`36 / 36 PASS`)

| Suite | Result | Scope |
|---|---|---|
| `scripts/verify-book-interest-validation.ts` | **4 / 4 PASS** | `normalizeIndianMobile`, 3 exams × 3 books = 9 books, 4 choices |
| `scripts/mcq-audit/37-verify-pricing-and-entitlements.ts` | **8 / 8 PASS** | 14 packages, IP block, isolation, Test Batch limits, cycles, legacy Pro, refund isolation |
| `scripts/mcq-audit/39-verify-upgrades-and-receipts.ts` | **3 / 3 PASS** | 7 upgrade quotes, partial credit allocation, `%PDF-` receipt generation |
| `scripts/mcq-audit/42-verify-leaderboard-unit.ts` | **4 / 4 PASS** | IST boundaries, anti-farming, competitive tie-break, privacy alias |
| `scripts/mcq-audit/45-verify-topic-availability-regression.ts` | **17 / 17 PASS** | Topic availability states, Reasoning V2, IP descriptive, cache invalidation, no answer leakage |
