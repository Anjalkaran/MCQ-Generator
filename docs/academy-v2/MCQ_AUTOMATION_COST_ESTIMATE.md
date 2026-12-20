# MCQ AUTOMATION COST ESTIMATE (BASED ON ACTUAL 10,987 UNIQUE QUESTIONS)

**Status:** **NO PAID AI WORKLOADS OR CLOUD SCHEDULER JOBS ENABLED YET** (awaiting explicit owner approval).

## 1. Initial Full-Bank Audit Estimate (10,987 Unique Questions; 3,628 Duplicates Skipped via Caching)

| Component | Volume | Estimated Cost (USD) |
| :--- | :--- | ---: |
| Deterministic Pre-Audit (Duplicates, Schema, Known Amendments) | 14,640 records | **$0.00** |
| Pass 1: Retrieval-Grounded Audit (Gemini 2.5 Flash / Flash-Lite, ~1,400 in / ~450 out tokens) | 10,987 unique questions | **~$3.52** |
| Pass 2: Independent Verification Solver (Amendment-sensitive & flagged subset) | ~5,500–7,000 questions | **~$2.29** |
| **Total One-Time Full-Bank Audit Estimate** | — | **~$5.81 – $8.71** |

## 2. Recurring Monthly Operating Cost Estimate (Incremental Only)
- **Daily Source Monitoring (Cloud Run Job + Scheduler):** ~$0.00–$0.50/month (within GCP free tier).
- **Selective Amendment Re-Verification + Weekly Syllabus Gap Generation (50–100 new MCQs/mo):** **~$0.50 – $2.50/month**.
- **Hard Cost Guardrails:** Checksum caching, incremental-only re-audits, per-run token ceiling, daily/monthly hard stop caps.
