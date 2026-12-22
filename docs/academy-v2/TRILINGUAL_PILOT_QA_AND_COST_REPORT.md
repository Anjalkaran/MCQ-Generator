# Anjalkaran Academy 2.0 — Consolidated Reuse-First Trilingual Migration & Completion Report

## 1. Original Production Language Coverage & Reconciliation (`quizwiz-be479`, Read-Only)
- **Raw Production Records Audited:** `14,377` active records across `topicMCQs` (`2,561`), `syllabusMCQs` (`2,740`), `questionBank` (`1,721`), `liveTestBank` (`7,355`) (excluding `263` archived `reasoningBank`).
- **Canonical Count Reconciliation (`10,954` vs `10,953`):** `10,954` by `normKey` vs `10,953` by strict alphanumeric `stemNorm` (`1` punctuation/whitespace duplicate).
- **240-Record Queue Reconciliation:** `9,397` migrated + `1,316` English-only + `215` minor corrections + `25` amendment-invalidated = `10,953` (`215 + 25 = 240`, accounting for all differences between raw missing counts and unique queue counts).
- **Export Script Permanently Fixed (`01-inventory-production-readonly.mjs`):** Preserves nested `translations`, flat `_ta`/`_hi`, `solution_hi`, `sourceLanguage`, provenance, and academic version (`test-export-schemas.mjs`: **3/3 PASS**).

## 2. Deterministic Migration & Per-Language Classification (`$0.00` AI Cost)
- **Reused Valid Language Variants (`TRANSLATION_MIGRATION_MAPPING.json`):** **`15,465`** variants across `9,397` canonical records (**`7,051` Tamil** + **`8,414` Hindi**).
- **Per-Language Independent Statuses (`12,403` = `10,953` canonical + `1,448` accepted `MODEL_QUESTION`s + `2` quarantined):**
  - **Tamil:** `4,847` `REUSE_VALID` | `2,260` `EXPLANATION_REQUIRED` | `218` `MINOR_CORRECTION` | `25` `AMENDMENT_UPDATE_REQUIRED` | `5,051` `TRANSLATION_REQUIRED` | `2` `QUARANTINED`.
  - **Hindi:** `5,489` `REUSE_VALID` | `2,990` `EXPLANATION_REQUIRED` | `218` `MINOR_CORRECTION` | `25` `AMENDMENT_UPDATE_REQUIRED` | `3,679` `TRANSLATION_REQUIRED` | `2` `QUARANTINED`.

## 3. Controlled Completion & Provider-Blocked Queue
- **Controlled Completion (`23-run-controlled-completion.ts`, Priority 1–2):** Completed **`603`** newly verified Tamil translations (`StageSpend=$0.076630` of `$3.00` cap; `$2.923370` stage allowance remaining).
- **Clean Provider Exit (`CIRCUIT_OPEN_ALL_MODELS`):** Halted safely when `gemini-3.5-flash-lite` returned `HTTP 503` and `gemini-3.5-flash` returned `HTTP 429` quota exhaustion.
- **Final Reconciled Coverage (`12,401` Eligible = `10,953` canonical + `1,448` accepted `MODEL_QUESTION`s; `2` quarantined excluded):**
  - **Complete English:** **`12,401`**
  - **Complete Tamil (Verified):** **`5,450`** (`4,847` reused complete + `603` newly completed; plus `2,260` valid TA missing explanation only)
  - **Complete Hindi (Verified):** **`5,489`** (`5,489` reused complete; plus `2,990` valid HI missing explanation only)
  - **Complete Trilingual (EN + TA + HI):** **`4,261`**
  - **Remaining Provider-Blocked Eligible Tasks:** **`10,751`** (`controlled-completion-checkpoint.json` preserved for immediate resume once Gemini 503/429 clears).
- **Deterministic Quality Gates (`trilingual-validator.ts`, `terminology-glossary.ts`, `statutory-index.ts`):**
  - Enforces Unicode script purity (zero Bengali/Telugu/Kannada/Devanagari leakage in Tamil; zero Tamil/foreign Indic in Hindi), comma-aware numeric/monetary parity (`₹25,000` treated as `25000`), and departmental glossary (`தற்காலிகப் பணி இடைநீக்கம்`, `பிழைப்பூதியம்`, `அகவிலைப்படி (DA)`).
  - **Academic Corrections Applied:** Post Office Act 2023 (`Sec 16`, `Sec 3(2)`, `Sec 5`), CCS Conduct `Rule 13(2)` vs `13(3)`, CCS CCA `Rule 10(6)` / `Rule 15(2)` / `FR 53 + DA`, POSA 2019 (`₹500` min balance, `2` adult joint SB), KVP `115` months, MSSC `31.03.2025`, POLI `Rule 58`.
  - **Quarantined Items:** `2` (`MDL-P6W-0127`, `MDL-P6W-0130`).
  - **Remaining Exceptions:** `0` unresolved academic exceptions (`1,793` `SOURCE_UNAVAILABLE` canonical MCQs honestly flagged).

## 4. Actual Expenditure & Cost Savings
- **Prior Cumulative Spend (Phase 5 + 5A + 6 + Pilot; `task-2954` spent `$0.00`):** `$1.412886 USD`
- **Controlled Completion Spend (Stage Cap `$3.00`):** `$0.076630 USD`
- **Total Cumulative Academic AI Expenditure (Cap `$10.00`):** **`$1.489516 USD`** (**`$8.510484 USD` remaining**)
- **Cost Savings from Reuse:** `15,465` existing valid variants reused at `$0.00` AI cost (`~$3.11 USD` saved vs naive full-bank translation).

## 5. Deployed Cloud Staging Verification (`https://anjalkaran-staging.web.app`, `web:v13`)
- **Cloud Run Revision:** `anjalkaran-staging-web-00013-cqb` (`min-instances=0`, Cloud Build `754ad7bc`, zero dev-only indicators).
- **Live Browser Checks (`24-verify-deployed-staging-v13.mjs`, `360 × 800`):**
  - **Practice Mode (`EN / தமிழ் / हिंदी`):** Expanded explanations, localised controls (`பயிற்சி முறை`, `அடுத்து`, `பயிற்சியை முடி`, `अभ्यास मोड`, `अगला`, `अभ्यास समाप्त करें`), selected answer preserved (`checked`), `0px` overflow.
  - **Formal Exam Mode (`EN / தமிழ் / हिंदी`):** Pre-submission answer secrecy (`secrecy=true`), timer & selected answer preserved, `0px` overflow.
  - **Topic-Wise MCQ Hub:** `0px` overflow, **`0` page errors**.
  - **Visual Evidence:** `docs/academy-v2/TRILINGUAL_PILOT_VISUAL_REVIEW.pdf` (6 deployed Cloud Staging pages).

## 6. Production Restrictions
- Production `quizwiz-be479` & `master` untouched; Controlled Autopilot & amendment cron disabled; Razorpay testing on hold; `A-EP001` `DRAFT`. Stopping at the Final Owner Acceptance Gate.
