# Existing Production Translation Schema & Reuse Audit Report

## 1. Read-Only Production Audit Scope (`quizwiz-be479`)
- Audited all 4 active MCQ collections directly via Firestore REST `GET`: `topicMCQs`, `syllabusMCQs`, `questionBank`, `liveTestBank`.
- Discovered schemas inside `content` JSON payloads: `topicMCQs:sourceLanguage`, `topicMCQs:translations`, `syllabusMCQs:sourceLanguage`, `syllabusMCQs:translations`, `syllabusMCQs:question_hi`, `syllabusMCQs:question_ta`, `syllabusMCQs:options_hi`, `syllabusMCQs:options_ta`, `syllabusMCQs:correctAnswer_hi`, `syllabusMCQs:correctAnswer_ta`, `syllabusMCQs:explanation_hi`, `syllabusMCQs:explanation_ta`, `questionBank:translations`, `questionBank:sourceLanguage`, `liveTestBank:translations`, `liveTestBank:question_hi`, `liveTestBank:options_hi`, `liveTestBank:correctAnswer_hi`, `liveTestBank:solution_hi`, `liveTestBank:sourceLanguage`, `liveTestBank:question_ta`, `liveTestBank:options_ta`, `liveTestBank:correctAnswer_ta`, `liveTestBank:explanation_hi`, `liveTestBank:explanation_ta`.

## 2. Collection-Level Inventory (Raw vs Unique)
| Collection | Docs | Raw MCQs | Unique Canonical | TA Raw | HI Raw | Both Raw | EN-Only Raw | Invalid TA | Invalid HI |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `topicMCQs` | 50 | 2561 | 2439 | 1507 | 2447 | 1497 | 104 | 71 | 12 |
| `syllabusMCQs` | 105 | 2740 | 2521 | 2437 | 2714 | 2427 | 16 | 72 | 27 |
| `questionBank` | 29 | 1721 | 1286 | 1721 | 1249 | 1249 | 0 | 106 | 15 |
| `liveTestBank` | 111 | 7355 | 6100 | 4214 | 4832 | 3308 | 1617 | 467 | 343 |

## 3. Deduplicated Canonical Totals (No Double-Counting)
- **Unique Canonical Production Questions:** **10953**
- **Valid Complete Trilingual (EN + TA + HI):** **4220**
- **Valid Complete Tamil:** **4794** (+ **2257** missing explanation only)
- **Valid Complete Hindi:** **5441** (+ **2973** missing explanation only)
- **English-Only (No TA or HI):** **1316**
- **Reusable Migrated Records (`TRANSLATION_MIGRATION_MAPPING.json`):** **9397** canonical records normalized to `translations.ta` / `translations.hi` at **$0.00 AI cost**.
- **Amendment-Invalidated Translations Excluded:** **20** TA / **23** HI flagged for retranslation rather than reusing outdated rules.

## 4. Root Cause of Pilot `Existing Valid Translations Reused: 0`
1. The Phase 5 export script (`01-export-prod-mcqs.ts`) stripped nested `translations`, `question_ta`/`question_hi`, `options_ta`/`options_hi`, and `explanation_ta`/`explanation_hi` fields into `prod-mcq-export.json`, recording only `questionTa`/`questionHi` (which missed the actual `translations` and `_ta`/`_hi` keys).
2. In the 100-question pilot selection, **88** items were newly generated Phase 6 `MODEL_QUESTION`s (not in production), and only **12** were Historical PYQs from `prod-mcq-export.json`.
3. Cross-checking those **100** pilot stems against raw `quizwiz-be479`: **12** matched production canonical stems, of which **9** already had valid Tamil and **12** already had valid Hindi in raw production!
