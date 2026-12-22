# Anjalkaran Academy 2.0 — 100-Question Trilingual Pilot QA & Cost Report

## 1. Frozen Baseline Preserved
- **Branch:** `academy-v2` (prior baseline commit `c06b4bbc`; production `quizwiz-be479` & `master` untouched).
- **Existing Canonical MCQs:** `10,954` | **Accepted New `MODEL_QUESTION`s:** `1,448` (`2` quarantined) | **Reasoning V2:** `1,000` (`3,000` EN/TA/HI variants) | **Deterministic Arithmetic:** `250/250 PASS` | **Correction Register:** `28` entries | **Remaining Exceptions:** `0` | **Source-Unavailable:** `1,793`.
- **Prior Cumulative AI Spend:** `$1.3847 USD`.

## 2. 100-Question Pilot Execution Results
- **Source Selection:** `docs/academy-v2/TRILINGUAL_PILOT_100_SELECTION.json` (`100` eligible questions, `0` quarantined).
- **Completed & Independently Verified:** **`70 / 100`** (`TRILINGUAL_PILOT_100_RESULTS.json`)
  - **Existing Valid Translations Reused:** `0`
  - **Newly Generated & Verified Trilingual Variants:** **`70`** (canonical 1-ID architecture with `translations.ta` & `translations.hi`)
  - **Failed Verification:** **`1`**
  - **Unprocessed Due to Provider `HTTP 503` / `35s` Bounded Timeout:** **`29`** (preserved cleanly without infinite retries or budget overrun)
- **Verified Domain Breakdown (70 Completed):**
  - Statutory Provisions: **15**
  - Service Rules (CCS / GDS): **12**
  - General Awareness: **12**
  - Basic Arithmetic: **12**
  - POSB & Small Savings: **10**
  - Postal Knowledge: **5**
  - PLI & RPLI: **2**
  - Historical PYQs: **2**

## 3. Actual Expenditure & Full-Bank Projection
| Metric | Tokens (In / Out) | Actual Cost (USD) |
|---|---:|---:|
| Pilot Translation (`gemini-3.5-flash-lite`) | `19,111` / `44,404` | **$0.019674** |
| Pilot Independent Verification & Back-Translation | `37,006` / `12,028` | **$0.008512** |
| **Total Pilot Expenditure (Cap: $0.15 USD)** | `56,117` / `56,432` | **$0.028186** |
| **New Cumulative Phase 5/5A/6/Pilot AI Spend (Cap: $10.00 USD)** | — | **$1.412886** |

- **Measured Cost per Verified Question (Translation + Verification):** `$0.028186 / 70` ≈ **`$0.000403 / question`** (note: includes tokens from 30 failed/halted attempts; steady-state cost is `~$0.00035–$0.00040 / question`).
- **Projected Cost for Complete Full-Bank Trilingual Expansion (`12,402` questions = `10,954` canonical + `1,448` accepted `MODEL_QUESTION`s):**
  - **`12,402 × $0.000403`** ≈ **`$5.00 USD`** (including independent verification pass) — well within the remaining `$8.5871` of the `$10.00` ceiling if separately authorised.

## 4. Student Interface & Visual QA (`TRILINGUAL_PILOT_VISUAL_REVIEW.pdf`)
- **Component Updated:** `src/components/mcq/mcq-client.tsx` (plus `src/components/quiz/mcq-client.tsx`) — added in-question `EN | தமிழ் | हिंदी` switcher reading canonical `translations.ta` and `translations.hi` while preserving `currentQuestionIndex`, canonical `selectedAnswers` selection, `BookmarkButton`, and timer state.
- **Live Staging Verification (`360 × 800` mobile, `anjalkaran-staging`):**
  - **9 / 9** captures across **Statutory Provisions**, **POSB & Small Savings**, and **Basic Arithmetic** in **English, Tamil, and Hindi**.
  - **Horizontal Overflow:** **`0px`** across all 9 captures.
  - **Selected Option State Preservation (`EN → தமிழ் → हिंदी`):** **`checked`** preserved across every switch.
  - **Page Errors:** **`0`**.

## 5. Consolidated Reasoning V2 Acceptance Reference
- Included baseline: `docs/academy-v2/REASONING_FINAL_CORRECTION_EVIDENCE.md` confirming balanced answers (`A:256/B:239/C:245/D:260`) + per-attempt shuffling, 50 Venn semantic corrections, 24-orientation 3D cube/dice validation, 12-topic diversity, EN/TA/HI parity, `0px` mobile overflow, `401/400/409` attempt ownership, server-side scoring, zero nested leakage, and Admin populated count (`1,000`) + preview modal.

## 6. Production Restrictions
- Production `quizwiz-be479` & `master` untouched; Controlled Autopilot disabled; Amendment monitoring cron disabled; Razorpay testing on hold; `A-EP001` strictly `DRAFT`; full-bank translation gated on owner sign-off.
