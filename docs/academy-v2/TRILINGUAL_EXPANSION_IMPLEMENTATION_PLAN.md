# Anjalkaran Academy 2.0 — Full Trilingual Expansion Implementation Plan (EN / TA / HI)

> **Authorization Gate:** Full-bank Tamil & Hindi translation is **NOT STARTED** and requires explicit Owner Authorization (and budget approval if total cumulative spend exceeds `$10.00`).

---

## 1. Eligible Translation Scope (Academic Gate)
Only **academically eligible** English canonical questions are translated—never unresolved exceptions, outdated stems, or unverified corrections:
1. **Existing Active Canonical English Questions:** `10,954` minus any items awaiting correction/exception resolution (`10,926` immediately eligible; remaining `28` eligible upon owner correction sign-off).
2. **Phase 6 Newly Verified `MODEL_QUESTION`s:** Up to `~1,500` independently verified `MODEL_QUESTION`s (after owner draft approval).
3. **Reasoning V2 Bank (`1,000` canonical questions):** **ALREADY 100% trilingual** (`3,000` EN/TA/HI variants) at `\$0.00` AI cost — excluded from translation expenditure.
4. **Existing Valid Tamil (`30`) & Hindi (`50`) Variants:** Preserved and validated rather than overwritten.

---

## 2. Canonical Single-ID Architecture & Parity Invariants
Every translated record uses one shared canonical document ID with synchronized language fields (`question_en/ta/hi`, `options_en/ta/hi`, `correctAnswer_en/ta/hi`, `explanation_en/ta/hi`, `officialCitation`, `examCategories`):
- **Option & Answer Parity:** Option order (`A/B/C/D`), numerical values, dates, percentages, currency (`₹30 lakh`, `₹9 lakh`), and statutory section numbers must match 100% deterministically across EN, TA, and HI.
- **Natural Terminology Standard:**
  - Avoid rigid word-for-word machine translation.
  - Use clear, exam-appropriate Tamil (e.g., `அஞ்சலக சேமிப்புக் கணக்கு`, `விரைவு அஞ்சல்`, `வலஞ்சுழி`) and Hindi (e.g., `डाकघर बचत खाता`, `स्पीड पोस्ट`, `दक्षिणावर्त`), retaining standard departmental acronyms (`POSB`, `PLI`, `RPLI`, `GDS`, `PA/SA`, `SCSS`, `MIS`, `DARPAN 2.0`) in parentheses where postal employees recognise them faster.

---

## 3. Automated Quality & Back-Translation Verification Pipeline
1. **Batch Translation (`gemini-3.5-flash-lite`):** 25 canonical questions per batch with strict JSON schema.
2. **Deterministic Parity Validator ($0.00):** Verifies equal option counts (`4`), exact preservation of all numbers/currency/dates/Acronyms, and zero empty or untranslated English-only strings.
3. **Independent Semantic & Back-Translation QA (`gemini-3.5-flash`):** Audits a **20% stratified sample** across statutory, POSB, arithmetic, and GA questions by back-translating Tamil/Hindi into English and verifying semantic equivalence + answer preservation.
4. **Resumable Checkpointing:** Saves progress per batch; zero direct writes to production `quizwiz-be479`.

---

## 4. Updated Combined Cost Estimate & Budget Governance
- **Estimated Cost for 10,954 Active + ~1,500 Phase 6 `MODEL_QUESTION`s (~12,454 Qs):**
  - Translation (`gemini-3.5-flash-lite`, ~3.87M in / ~7.5M out): **~\$3.87**
  - 20% Independent Back-Translation / Semantic QA (`gemini-3.5-flash`): **~\$4.83**
  - 15% Retry Buffer: **~\$1.31**
  - **Total Trilingual Expansion Estimate:** **~\$10.01 USD** *(token-based projection, not a guaranteed billing cap)*.
- **Proposed Revised Cumulative Ceiling:** **\$15.00 USD** (requires explicit owner approval before launching full-bank translation).
