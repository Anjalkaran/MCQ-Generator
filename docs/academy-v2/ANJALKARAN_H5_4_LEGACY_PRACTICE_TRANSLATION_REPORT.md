# ANJALKARAN — STAGE H5.4 LEGACY PRACTICE TRANSLATION REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Audit Target:** `101` unmapped non-`liveTestBank` legacy practice items in `quizwiz-be479` (`62` `topicMCQs`, `27` `questionBank`, `12` `syllabusMCQs`)

---

## 1. Read-Only Firestore Audit Results (`task-6959`)

All `101` items across `28` unique Firestore documents were retrieved read-only from `quizwiz-be479` (`missingDocs: 0`) and cross-checked against `TRANSLATION_MIGRATION_MAPPING.json`:

| Collection | Total | Valid MCQ | Missing Answer/Invalid | Canonical Duplicates | IP-Only (`DEFERRED_BY_OWNER`) | Eligible Priority/Shared |
|---|---:|---:|---:|---:|---:|---:|
| `topicMCQs` | 62 | 57 | 5 | 0 | 0 | **57** |
| `questionBank` | 27 | 27 | 0 | 0 | 0 | **27** |
| `syllabusMCQs` | 12 | 12 | 0 | 0 | 1 (`CCS (Conduct) Rules, 1964`) | **11** |
| **Total** | **101** | **96** | **5** | **0** | **1** | **95** |

- **Existing Translations:** `0` Tamil (`hasTa: 0`), `0` Hindi (`hasHi: 0`).
- **Source Topics/Files Observed:** `forein post mcq.docx` (52), `MTS` (15), `POSTMAN` (6), `PA` (6), `Time and work` (6), `annual report.json` (3), `IPPB 1.json` (3), `Average` (2), `CCS (Conduct) Rules, 1964` (1, IP-only deferred), `vol vi-i 1.json` (1), `pnop.json` (1), `Schedule of Financial Powers of Divisional Heads, Heads of Circle` (1), `Refusal of article` (1), `Delivery of mails` (1), `Consumer Protection Act.json` (1), `DIGIPIN.json` (1).

---

## 2. Translation Execution Status

- **Status:** `ELIGIBLE_MANIFEST_PREPARED_PENDING_QUOTA` (`$0.00` spent; `$0.03 USD` cap untouched).
- Because `gemini-3.5-flash-lite` tripped `HTTP 429` / `503` (`CIRCUIT_OPEN_ALL_MODELS`) during Track A, paid translation of the `95` eligible non-IP legacy items was not forced. The `5` invalid items (`missingAns`) and `1` IP-only item remain excluded.
- `1,455` `liveTestBank` entries remain deferred to formal-exam classification.
