# ANJALKARAN ACADEMY 2.0 — PHASE 5 INVENTORY RECONCILIATION, PILOT VALIDATION & AI COST APPROVAL GATE

**Date:** 2026-12-20  
**Branch:** `academy-v2`  
**Production (`quizwiz-be479`):** **READ-ONLY ONLY — 100% UNTOUCHED**  
**Cloud Staging (`anjalkaran-staging`):** Updated with reconciled counts & zero-false-positive correction register.

---

## 1. Exact 30-Record Inventory Reconciliation (100.00% Accounted For)

### Root Cause of the Previous 30-Record Discrepancy
- Previous formula: `14,640 total − 10,982 unique = 3,658`, while reported redundant copies were `3,628` (leaving **30 unaccounted records**).
- **Root Cause Found:** Direct read-only inspection of `syllabusMCQs/7uipHUDlPYyA38G2JT6h` proved those 30 records (10 in `syllabusMCQs` + 20 in `liveTestBank`) were **NOT empty or corrupt** — they are **trilingual MCQ objects** storing `question_en`, `question_hi`, `question_ta`, `options_en`, `correctAnswer_en`, and `explanation_en` instead of `question`/`options`.
- **Parser Fixed & Re-Run:** `scripts/mcq-audit/01-inventory-production-readonly.mjs` now extracts `question_en` / `options_en` / `correctAnswer_en` / `explanation_en` cleanly.

### Reconciled Production Baseline (`quizwiz-be479`)

| Metric | Before Reconciliation | After Reconciliation | Verification |
| :--- | ---: | ---: | :--- |
| **Total Question Records** | 14,640 | **14,640** | Exact |
| **Unique Normalized Questions** | 10,982 | **10,987** | +5 unique from the 30 trilingual records |
| **Duplicate Groups** | 2,640 | **2,645** | Canonical mapping preserved (0 deleted) |
| **Redundant Duplicate Records** | 3,628 | **3,653** | `10,987 + 3,653 = 14,640` (**0 unaccounted!**) |
| **With Explanations** | 13,845 | **13,875** | +30 recovered explanations |
| **Without Explanations** | 795 | **765** | Exact target for Priority 3 |
| **Invalid / Incomplete Records** | 30 | **10** | Genuine incomplete option/answer records |
| **Previous-Year Candidates** | 1,768 | **1,768** | Preserved with historical-answer policy |
| **Amendment-Sensitive Questions** | 5,471 | **5,479** | Priority 2 queue |

---

## 2. Independent Pilot Validation (False Positives Caught & Fixed)

### Honest Audit of Initial Keyword-Only Pilot
- In the first 100-question pilot, **21 of 25** flagged "amendment corrections" were **FALSE POSITIVES** caused by naive regex matching (`1898`, `1933`, `4.5 lakh`, `15 lakh`) in distractor options or in stems that **already taught the new 2023/2024 law** (e.g., *"What is the official title of the new Act that replaces the Indian Post Office Act, 1898? → The Post Office Act, 2023"*).
- **Engine Corrected Before Scaling:**
  - Expanded Official Academic Source Registry from 9 to **12 authoritative GoI/India Post sources** (added **Bharatiya Nyaya Sanhita (BNS), 2023** replacing IPC 1860 w.e.f. `01.07.2024`, **Press & Registration of Periodicals Act, 2023**, and **DPDPA, 2023**).
  - Upgraded `src/lib/mcq-audit/amendment-engine.ts` with answer-aware false-positive guards.
- **Re-Verified Precision Results (`20/20` True Positives, `0` False Positives):**
  - **2 Outdated POMIS ₹4.5L answers** (`CORR-015`, `017` — current limit ₹9L/₹15L w.e.f. 01.04.2023).
  - **2 Outdated SCSS ₹15L answers** (`CORR-016`, `018` — current limit ₹30L w.e.f. 01.04.2023).
  - **5 Outdated IPO Act 1898 / Exclusive Privilege answers** (`CORR-001`, `011`, `012`, `014`, `019` — repealed w.e.f. 18.06.2024 by Post Office Act 2023).
  - **7 Outdated IPC 1860 answers** (`CORR-002`–`006`, `020` — replaced w.e.f. 01.07.2024 by BNS 2023).
  - **4 Historical 2024 PYQs** (`CORR-007`, `008`, `009`, `010` — properly preserved as `VERIFIED_HISTORICAL` with current-rule update banner).
  - **1 Legacy Clause Question Found During Reconciliation:** `syllabusMCQs/7uipHUDlPYyA38G2JT6h` teaches *"control and administration of Department of Posts is vested in DG Posts"* (needs update to **Postal Services Board / Secretary (Posts)**).

---

## 3. Section 14 — AI Provider Status, Verified Pricing & Expenditure Approval Gate

### Current Blocker for Full-Bank Live AI Pass
- Checked local environment and `anjalkaran-staging` Secret Manager: **`GEMINI_API_KEY` is NOT configured yet** (`LOCAL_ENV_GEMINI=False`, not present in staging Secret Manager).
- **Resumable Cost-Capped Engine Built & Ready:**
  - Secure masked setup script: `scripts/configure-gemini-local.ps1` (saves key only to gitignored `.env.gemini.local`).
  - Full-bank resumable runner: `scripts/mcq-audit/run-full-bank-ai-audit.mjs` (deduplicates to `10,987` canonical questions, processes strictly in Priority 1→5 order, tracks real `usageMetadata` tokens, saves batch checkpoints, and enforces `--max-spend-usd` hard stop).

### Official Gemini 2.5 Flash Pricing & Proposed Expenditure Ceiling (`10,987` Canonical Questions)
- **Model:** `gemini-2.5-flash` (Official Google AI Standard Paid Tier: **`$0.15 / 1M` input tokens**, **`$0.60 / 1M` output tokens**; Batch API 50% discount available).
- **Step A — 25-Question Live Calibration Run (First):** `~$0.01 – $0.02` (measures exact real tokens & accuracy before full-bank run).
- **Step B — Full-Bank Retrieval-Grounded Audit (`10,987` canonical questions, batched 5/call with cached source context):**
  - Pass 1 (Audit + Official Citation + Missing Explanations for 765 questions): `~18M input / ~5.5M output tokens` → **`~$6.00`**
  - Pass 2 (Independent Verification Solver on ~3,000 amendment-sensitive/flagged questions): `~5M input / ~1.5M output tokens` → **`~$1.65`**
  - **Recommended Hard Expenditure Cap (`--max-spend-usd`):** **`$10.00`** (expected actual spend **`$6.50 – $8.50`**; automatic hard stop at `$10.00`).
- **Infrastructure Cost:** **`$0.00`** (runs locally or via Cloud Run Job within free tier; zero Cloud Scheduler jobs enabled until separately approved).
