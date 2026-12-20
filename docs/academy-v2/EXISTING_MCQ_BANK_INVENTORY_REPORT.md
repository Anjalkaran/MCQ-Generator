# ANJALKARAN ACADEMY 2.0 — EXISTING PRODUCTION MCQ BANK INVENTORY REPORT

**Date:** 2026-12-20T12:35:07.549Z  
**Production Project Inspected:** `quizwiz-be479` (**Strictly Read-Only GET** — zero writes, zero student PII/payment collections read)  
**Local Academic Snapshot (Gitignored):** `scratch/mcq-audit/prod-mcq-export.json`

---

## 1. Executive Summary (Actual Live Production Counts)

| Metric | Actual Production Count |
| :--- | ---: |
| **Total Existing Question Records** | **14,640** |
| **Unique Normalized Questions** | **10,987** |
| **Exact / Normalized Duplicate Groups** | **2,645** (3,653 duplicate records) |
| **Topic-wise & Syllabus MCQs** | **5,301** |
| **Detected PYQ Candidates (Heuristic)** | **1,768** |
| **Model / Practice / Bank Questions** | **12,872** |
| **Questions WITH Explanations** | **13,875** (94.8%) |
| **Questions WITHOUT Explanations** | **765** (5.2%) |
| **Questions WITH Official References** | **0** |
| **Questions WITHOUT Official References** | **14,640** |
| **Amendment-Sensitive Questions (Priority Audit)** | **5,479** |
| **Invalid / Incomplete Question Records** | **10** |
| **Tamil Variant / Language Present** | **30** |
| **Hindi Variant / Language Present** | **50** |

---

## 2. Breakdown by Firestore Collection

| Firestore Collection | Documents | Extracted Questions |
| :--- | ---: | ---: |
| `topicMCQs` | 50 | **2,561** |
| `syllabusMCQs` | 105 | **2,740** |
| `questionBank` | 29 | **1,721** |
| `reasoningBank` | 263 | **263** |
| `dailyTests` | 54 | **0** |
| `weeklyTests` | 8 | **0** |
| `liveTests` | 14 | **0** |
| `liveTestBank` | 111 | **7,355** |
| `topics` (Metadata) | 355 | — |
| `categories` (Metadata) | 218 | — |
| `syllabi` (Metadata) | 4 | — |

---

## 3. Breakdown by Examination Category

| Examination | Question Records |
| :--- | ---: |
| MTS | 5,708 |
| PA | 5,525 |
| IP | 3,202 |
| POSTMAN | 2,116 |
| GROUP B | 362 |
| UNASSIGNED | 338 |
| POSTMAN,PA | 1 |

---

## 4. Breakdown by Syllabus Part & Language

### By Part
- **Unassigned:** 12,079
- **Part A:** 1,541
- **Paper-I:** 835
- **Paper I:** 115
- **Part B:** 70

### By Primary Language Tag
- **English:** 14,640

---

## 5. Top 15 Topics by Existing Question Count

| Topic | Question Records |
| :--- | ---: |
| Products and Services: Mails, Banking & Remittances, Insurance, Stamps and Business | 445 |
| Annual Reports and Book of Information | 219 |
| CCS (Conduct) Rules, 1964 | 213 |
| Bihar | 212 |
| Organization of the Department | 202 |
| PART B (SET1)_merged_1773472163179.json | 200 |
| PA set 15 (Model Test)_merged_1780426428284.json | 200 |
| Indian Geography | 199 |
| Civics | 190 |
| Post Office Guide Part II | 180 |
| PA Set 13(Practice)_merged_1780404267671.json | 178 |
| Daliy test 1 MTS/PM_merged_1782998445931.json | 158 |
| PA Set 17 (Model Test)_merged_1781268208781.json | 153 |
| Karnataka.json | 150 |
| The Constitution of India_merged_1786873855709.json | 146 |

---

## 6. Key Initial Audit Observations
1. **Official Reference Gap:** 14,640 of 14,640 questions lack structured official source citations and require source grounding during the automated audit.
2. **Amendment Exposure:** 5,479 questions reference postal legislation, statutory limits, PSB/organisational structure, POSB/PLI rules, or service rules and must be verified against the **Post Office Act, 2023**, **Post Office Rules, 2024**, **Post Office Regulations, 2024**, and current DoP/DoEA/DoPT orders.
3. **Deduplication Opportunity:** 2,645 exact/normalized duplicate groups (3,653 redundant entries) exist across collections — preserving PYQ occurrences while consolidating redundant copies will measurably improve student practice quality.
4. **Zero Production Modifications:** This inventory was collected strictly via read-only HTTP `GET` requests; `quizwiz-be479` remains 100% untouched.
