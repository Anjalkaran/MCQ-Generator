# ANJALKARAN ACADEMY 2.0 — TRILINGUAL QUESTION BANK EXPANSION PLAN

**Date:** 2026-12-20  
**Scope:** Expanding the verified canonical English question bank (**`10,987` unique canonical questions**) into **English + Tamil + Hindi** under one shared canonical academic identity (`questionId`).  
**Status:** **PLANNING & COST ESTIMATE ONLY — NOT INITIATED PENDING OWNER APPROVAL.**

---

## 1. Strict Sequencing Rule
- **NEVER translate unverified or outdated questions.**
- Execute trilingual expansion **ONLY AFTER** Phase 5 full-bank verification approves each canonical English question (`VERIFIED_CURRENT` or `VERIFIED_HISTORICAL`).

## 2. Canonical Shared-Identity Schema
- Each canonical question retains its stable ID and existing English fields (`question`, `options`, `correctAnswer`, `explanation`) with zero breaking changes to existing tests, bookmarks, or `mcqHistory`.
- Adds parallel verified language fields (`question_ta`, `options_ta`, `explanation_ta`, `question_hi`, `options_hi`, `explanation_hi`) — matching the exact schema already discovered in the 30 existing trilingual records in `quizwiz-be479`.

## 3. Quality & Parity Gates
1. Identical 4-option count and matching correct-answer index across EN/TA/HI.
2. Exact preservation of numerical constants, statutory dates (`18.06.2024`, `16.12.2024`, `₹9 lakh`, `₹30 lakh`), and Section/Rule numbers.
3. Natural educational Tamil and Hindi while retaining familiar official English postal terms (e.g., *Postal Services Board*, *GDS*, *BO Daily Account*, *POSB*, *PLI*).
4. Independent back-translation/parity check on every batch before staging approval.

## 4. Estimated One-Time Trilingual Expansion Cost (`10,987` Canonical Questions × 2 Target Languages)
- **Using `gemini-2.5-flash` (`$0.15/1M` input, `$0.60/1M` output):**
  - Tamil + Hindi translation + explanation parity (`~12M input / ~14M output tokens`): **`~$10.20`**
  - Independent parity verification pass (sampled + all numerical/statutory questions): **`~$2.80`**
  - **Total Estimated Cost for Full Trilingual Expansion:** **`~$13.00 – $16.00` one-time** (recommended phased rollout: start with Priority 1 MTS + Postman Part A ~2,500 canonical questions for **`~$3.50`**).
