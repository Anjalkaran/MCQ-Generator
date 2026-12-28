# Phase 5 — Mandatory 25-Question Calibration & Revised Active Inventory Report

## 1. Live Gemini API Model & Pricing Verification
- Credential source: `.env.gemini.local` (verified live via Google Generative Language API; never printed or committed).
- Finding: `gemini-2.5-flash-lite` returned HTTP 404 (retired for new users) directing to `gemini-3.5-flash-lite`.
- Verified active models used:
  - **Tier 1 (Full-Bank Canonical Pass):** `gemini-3.5-flash-lite` (estimated rate: $0.10 / 1M input, $0.40 / 1M output+thinking).
  - **Tier 2 (Independent High-Risk & Amendment Verification):** `gemini-3.5-flash` (estimated rate: $0.30 / 1M input, $2.50 / 1M output+thinking).

## 2. Mandatory 25-Question Dual-Pass Calibration Results
| Metric | Tier 1 (`gemini-3.5-flash-lite`) | Tier 2 (`gemini-3.5-flash`) |
|---|---:|---:|
| Sample Size (All 9 Required Archetypes) | 25 | 25 |
| Actual Input Tokens | 5,977 | 5,977 |
| Actual Output + Thinking Tokens | 3,743 | 11,206 |
| Latency | 7.7s | 139.1s |
| Actual Calibration Cost | $0.002095 | $0.029808 |
| Answer Verification Agreement | **24/25 (96%)** | **24/25 (96%)** |
| Status Agreement | **21/25 (84%)** | **21/25 (84%)** |
| Unsupported Registry Citations | **0** | **0** |
| Obsolete-Distractor False Positives | **0** | **0** |

- **Key Calibration Insight:** Tier 2 caught 3 statutory amendment replacements (`IPC/CrPC/Act 1898`) and 1 outdated international postal union name (`AOPU → APPU`) that Tier 1 marked current. Therefore, our full-bank architecture automatically escalated **100% of Priority 1 direct amendment hits** and **100% of Tier-1 flagged items** to Tier 2 (`gemini-3.5-flash`).

## 3. Revised Active Question Inventory (After Legacy Reasoning Exclusion)
| Category | Count | Notes |
|---|---:|---|
| Original Production Export (`quizwiz-be479`, Read-Only) | **14,640** | 0 unaccounted |
| Excluded Legacy `reasoningBank` (Base64 PNG Images) | **-263** | Archived; **0** cross-collection overlap with active MCQ banks |
| **Revised Active Total Records** | **14,377** | `topicMCQs` (2,561), `syllabusMCQs` (2,740), `questionBank` (1,721), `liveTestBank` (7,355) |
| **Revised Active Unique Canonical Questions** | **10,954** | Deduplicated cleanly (`10,987 - 33 = 10,954`) |
| Redundant Active Duplicate Records | **3,423** | Across 2,630 duplicate groups; findings reused without deleting production records |
| Active Canonical Missing Explanations | **488** | Enriched during audit |
| Active Canonical Amendment-Sensitive | **4,051** | Prioritized in P1/P2 |
| Active Canonical PYQs | **1,330** | Historical wording preserved |
