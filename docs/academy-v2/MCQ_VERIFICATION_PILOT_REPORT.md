# 100-QUESTION STAGING AUDIT PILOT REPORT

**Date:** 2026-12-20T12:11:07.437Z
**Source Export:** Read-only snapshot of `quizwiz-be479` (14,640 total / 10,982 unique questions; **zero production writes**).
**Pilot Sample Size:** **100 real production questions** (stratified across Amendment-Impacted, Authentic PYQ, Topic Postal Knowledge, Reasoning, Duplicates, and Invalid/Missing Explanations).

## 1. Pilot Classification Summary

| Audit Status | Pilot Count |
| :--- | ---: |
| `OUTDATED` | **20** |
| `VERIFIED_HISTORICAL` | **17** |
| `SOURCE_REQUIRED` | **13** |
| `VERIFIED_CURRENT` | **15** |
| `INCOMPLETE_EXPLANATION` | **25** |
| `DUPLICATE_CANDIDATE` | **10** |

## 2. Full-Bank Deterministic Amendment Impact Scan (Zero AI Cost)

Across all **14,640** production questions, deterministic statutory/order pattern checks immediately flagged **63** directly amendment-impacted records:
- `AMD-POA-2023-REPEAL-1898`: **22** questions
- `AMD-POR-2024-SUPERSEDE-1933`: **1** questions
- `AMD-POSB-MIS-LIMIT-2023`: **16** questions
- `AMD-POSB-SCSS-LIMIT-2023`: **24** questions

## 3. Pilot Validation Findings
- **Correction Proposals Prepared:** 25 structured proposals saved to `EXISTING_MCQ_CORRECTION_REGISTER.json`.
- **PYQ Preservation:** Authentic PYQs impacted by later amendments were classified `VERIFIED_HISTORICAL` (original wording & official answer preserved; current-rule update banner attached).
- **Cost of Deterministic Pre-Pass + Pilot:** **$0.00** (no paid LLM calls invoked prior to owner budget approval).
