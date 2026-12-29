# ANJALKARAN — STAGE H5.5 TRANSLATION QUEUE RECONCILIATION

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`

---

## 1. Reconciliation: `6,733` Unique Items vs `10,295` vs `11,354` Language Tasks

| Metric | Count | Exact Explanation |
|---|---:|---|
| `MISSING_TRANSLATION_QUEUE.json` unique items | **6,733** | `5,177` mapped priority/shared + `1,455` `liveTestBank` + `101` legacy non-formal (`62` `topicMCQs` + `27` `questionBank` + `12` `syllabusMCQs`) |
| `controlled-completion-queue.json` total tasks | **11,354** | Language-level expansion of all missing `ta` and `hi` fields (`5,998` TA + `5,356` HI), including `2,769` `MDL-*` tasks, `986` `topicMCQs`, `331` `syllabusMCQs`, `485` `questionBank`, and `6,783` `liveTestBank` |
| Previously reported `10,295` language tasks (Stage H5.2) | **10,295** | Equals `11,354` total language tasks minus `1,059` already completed in the initial checkpoint (`11,354 - 1,059 = 10,295`) |
| Completed (`doneKeys`) as of Stage H5.5 | **1,322** | `813` Tamil + `509` Hindi (all `MDL-*`) |
| Retryable failed-validation keys (`retryByKey`) | **329** | `201` Tamil + `128` Hindi (all `MDL-*`) |
| Pending (`not yet attempted`) | **9,703** | `4,984` Tamil + `4,719` Hindi |

---

## 2. Scope Filtering: Remaining Eligible vs Excluded (`10,032` Not-Yet-Done)

| Source Root | Completed | Retryable (Eligible) | Pending (Eligible) | Excluded (`liveTestBank` Formal Exam) | Remaining Eligible Total |
|---|---:|---:|---:|---:|---:|
| `MDL-*` (Model Questions) | 1,322 | **329** | **1,118** | 0 | **1,447** |
| `topicMCQs` | 0 | 0 | **986** | 0 | **986** |
| `syllabusMCQs` | 0 | 0 | **331** | 0 | **331** |
| `questionBank` | 0 | 0 | **485** | 0 | **485** |
| `liveTestBank` (Formal Exam) | 0 | 0 | 0 | **6,783** (`3,374` TA + `3,409` HI) | **0 (EXCLUDED)** |
| **Total** | **1,322** | **329** | **2,920** | **6,783** | **3,249** |

- **Remaining Eligible by Language (`3,249`):** `1,811` Tamil (`201` retry `MDL` + `1,610` pending across `MDL`/`topicMCQs`/`syllabusMCQs`/`questionBank`) + `1,438` Hindi (`128` retry `MDL` + `1,310` pending).
- **By Task Type:** `1,322` `TRANSLATION_REQUIRED` done; `3,249` eligible remaining (`TRANSLATION_REQUIRED` / `EXPLANATION_REQUIRED` / `MINOR_CORRECTION`); `6,783` `liveTestBank` excluded.
