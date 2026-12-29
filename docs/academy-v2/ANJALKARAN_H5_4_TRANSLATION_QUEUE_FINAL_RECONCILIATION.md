# ANJALKARAN — STAGE H5.4 TRANSLATION QUEUE FINAL RECONCILIATION

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Sources Reconciled:**
- `docs/academy-v2/MISSING_TRANSLATION_QUEUE.json`
- `docs/academy-v2/TRANSLATION_MIGRATION_MAPPING.json`
- `scratch/mcq-audit/controlled-completion-queue.json`
- `scratch/mcq-audit/controlled-completion-checkpoint.json`

---

## 1. `MISSING_TRANSLATION_QUEUE.json` Top-Level Reconciliation (`6,733` Unique Items)

| Category | Count | Notes |
|---|---:|---|
| Unique items in `MISSING_TRANSLATION_QUEUE.json` | **6,733** | Across 6 buckets (`tamilOnlyRequired`: 2,346; `hindiOnlyRequired`: 983; `bothLanguagesRequired`: 1,316; `explanationsOnlyRequired`: 1,848; `minorCorrectionsRequired`: 215; `completeRetranslationRequired`: 25) |
| Mapped priority/shared items (`TRANSLATION_MIGRATION_MAPPING.json`) | **5,177** | Eligible for priority/shared translation pipeline (`0` exclusive-IP mapped entries) |
| Unmapped legacy items (`liveTestBank`) | **1,455** | Deferred formal exam bank |
| Unmapped legacy practice items (`topicMCQs`: 62, `questionBank`: 27, `syllabusMCQs`: 12) | **101** | Audited separately in `ANJALKARAN_H5_4_LEGACY_PRACTICE_TRANSLATION_REPORT.md` |
| **Total Accounted** | **6,733** | **0 unaccounted** (`5,177 + 1,455 + 101 = 6,733`) |

---

## 2. Language-Task Queue Reconciliation (`controlled-completion-queue.json`: `11,354` Tasks)

### 2.1 By Language

| Language | Total Tasks | Completed (`doneKeys`) | Retry Queue (`retryByKey` unique) | Pending (`not yet attempted`) | Remaining Total (`Retry + Pending`) |
|---|---:|---:|---:|---:|---:|
| Tamil (`ta`) | 5,998 | **813** | 201 | 4,984 | 5,185 |
| Hindi (`hi`) | 5,356 | **509** | 128 | 4,719 | 4,847 |
| **Total** | **11,354** | **1,322** | **329** | **9,703** | **10,032** |

*(Note: `cp.retryQueue` raw length is `1,324` across historical retries, representing `527` unique keys overall and `329` unique pending keys in `controlled-completion-queue.json`.)*

### 2.2 By Priority Tier (`1`–`8`)

| Priority | Total | Completed | Retry | Pending |
|---|---:|---:|---:|---:|
| Priority 1 | 458 | 442 | 16 | 0 |
| Priority 2 | 429 | 385 | 44 | 0 |
| Priority 3 | 192 | 96 | 96 | 0 |
| Priority 4 | 167 | 106 | 37 | 24 |
| Priority 5 | 377 | 190 | 40 | 147 |
| Priority 6 | 477 | 103 | 96 | 278 |
| Priority 7 | 669 | 0 | 0 | 669 |
| Priority 8 | 8,585 | 0 | 0 | 8,585 |
| **Total** | **11,354** | **1,322** | **329** | **9,703** |

### 2.3 By Task Type

| Task Type | Total | Completed | Retry | Pending |
|---|---:|---:|---:|---:|
| `TRANSLATION_REQUIRED` | 6,098 | 1,322 | 329 | 4,447 |
| `EXPLANATION_REQUIRED` | 5,250 | 0 | 0 | 5,250 |
| `MINOR_CORRECTION` | 6 | 0 | 0 | 6 |
| **Total** | **11,354** | **1,322** | **329** | **9,703** |

---

## 3. Honesty Statement

Translation completion is **NOT** declared complete: `1,322 / 11,354` language tasks are completed in staging checkpoints, `10,032` remain (`329` retryable validation failures + `9,703` pending `PENDING_PROVIDER_QUOTA`), and zero translations have been written to production.
