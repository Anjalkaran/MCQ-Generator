# 100-QUESTION STAGING AUDIT PILOT REPORT

**Date:** 2026-12-20T12:35:17.565Z
**Source Export:** Read-only snapshot of `quizwiz-be479` (14,640 total / 10,987 unique questions; **zero production writes**).
**Pilot Sample Size:** **100 real production questions** (stratified across Amendment-Impacted, Authentic PYQ, Topic Postal Knowledge, Reasoning, Duplicates, and Invalid/Missing Explanations).

## 1. Pilot Classification Summary

| Audit Status | Pilot Count |
| :--- | ---: |
| `OUTDATED` | **16** |
| `VERIFIED_HISTORICAL` | **16** |
| `SOURCE_REQUIRED` | **14** |
| `VERIFIED_CURRENT` | **19** |
| `INCOMPLETE_EXPLANATION` | **25** |
| `DUPLICATE_CANDIDATE` | **10** |

## 2. Full-Bank Deterministic Amendment Impact Scan (Zero AI Cost)

Across all **14,640** production questions, deterministic statutory/order pattern checks immediately flagged **20** directly amendment-impacted records:
- `AMD-POA-2023-REPEAL-1898`: **6** questions
- `AMD-POR-2024-SUPERSEDE-1933`: **0** questions
- `AMD-POSB-MIS-LIMIT-2023`: **3** questions
- `AMD-POSB-SCSS-LIMIT-2023`: **2** questions
- `AMD-BNS-2023-REPLACE-IPC`: **9** questions
- `AMD-PRP-2023-REPLACE-1867`: **0** questions

## 3. Pilot Validation Findings
- **Correction Proposals Prepared:** 20 structured proposals saved to `EXISTING_MCQ_CORRECTION_REGISTER.json`.
- **PYQ Preservation:** Authentic PYQs impacted by later amendments were classified `VERIFIED_HISTORICAL` (original wording & official answer preserved; current-rule update banner attached).
- **Cost of Deterministic Pre-Pass + Pilot:** **$0.00** (no paid LLM calls invoked prior to owner budget approval).
