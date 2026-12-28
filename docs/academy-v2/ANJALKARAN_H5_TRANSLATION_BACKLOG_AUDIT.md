# ANJALKARAN — STAGE H5 TRANSLATION BACKLOG AUDIT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Authoritative Sources:** `docs/academy-v2/MISSING_TRANSLATION_QUEUE.json`, `docs/academy-v2/ANJALKARAN_TRANSLATION_COMPLETION_REPORT.md`

---

## 1. Canonical Inventory & Queue Breakdown

- **Total Canonical Questions:** `12,401` (`10,953` existing + `1,448` accepted `MODEL_QUESTION`s; `2` quarantined excluded)
- **Complete English:** `12,401` (`100%`)
- **Complete Verified Tamil:** `5,571` (`4,847` reused + `724` newly completed)
- **Complete Verified Hindi:** `5,824` (`5,489` reused + `335` newly completed)
- **Complete Trilingual (`EN + TA + HI`):** `4,593`
- **Resumable Checkpoint (`controlled-completion-checkpoint.json`):** `doneKeys: 1,059`, `retryQueue: 699`, remaining eligible tasks `10,295` (paused at Gemini `HTTP 429` quota boundary; English fallback active in student UI).

### Queue Counts (`MISSING_TRANSLATION_QUEUE.json`)

| Queue Category | Count |
|---|---:|
| `tamilOnlyRequired` | `2,346` |
| `hindiOnlyRequired` | `983` |
| `bothLanguagesRequired` | `1,316` |
| `explanationsOnlyRequired` | `1,848` |
| `minorCorrectionsRequired` | `215` |
| `completeRetranslationRequired` | `25` |

### Priority Exam vs Exclusive-IP Split (Stage H5.2 Reconciliation)

Cross-referencing `MISSING_TRANSLATION_QUEUE.json` (`6,733` unique queue entries / `10,295` remaining language-level tasks) against `TRANSLATION_MIGRATION_MAPPING.json`:
- **Priority (`MTS`, `POSTMAN`, `PA`, or shared):** `5,177` entries (prioritized).
- **Exclusively IP-only mapped:** `0` entries (`DEFERRED_BY_OWNER`).
- **Unmapped legacy `collections` metadata:** `1,556` entries (to be filtered by priority exam tags before any paid run).

---

## 2. Controlled Pipeline Safeguards

- Executed via resumable `scripts/mcq-audit/23-run-controlled-completion.ts` with postal terminology glossary (`src/lib/mcq-audit/terminology-glossary.ts`), Unicode script validation (`trilingual-validator.ts`), duplicate prevention, and strict budget ceilings (`$10.00` cumulative academic cap).
