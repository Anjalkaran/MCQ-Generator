# ANJALKARAN — STAGE H5.5 AUTOMATED TRANSLATION WORKER REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Worker Script:** `scripts/mcq-audit/24-run-translation-recovery-worker.ts`
**Scheduled Daemon:** `task-7043` (`CronExpression: "*/30 * * * *"`, `IsDaemon: true`, `MaxIterations: 24`)

---

## 1. Architecture & Safeguards Implemented

1. **Single-Instance Lock (`scratch/mcq-audit/translation-recovery.lock`):** Checks active PID and lock age (`< 600s`) before starting to prevent concurrent duplicate workers and duplicate billing.
2. **Controlled Quota Probe:** Runs a single lightweight `gemini-3.5-flash-lite` probe (`probeGemini`) at startup; if `HTTP 429` / `503`, logs `DEFERRED_PROVIDER_QUOTA` to `scratch/mcq-audit/translation-recovery-status.json` and exits cleanly until the next 30-minute cron tick.
3. **Prioritization & Scope Exclusion:**
   - Prioritizes the **`329`** retryable tasks first, then remaining eligible pending priority/shared tasks.
   - Explicitly **excludes** `liveTestBank::*` (`6,783` formal exam bank items) and `ipOnly` / `IP` items.
4. **Rate-Limit, Retry-After & Circuit Breaker:** Respects `HTTP 429` / `503`, honors `Retry-After` headers, uses exponential backoff (`2s * 2^n`), and trips after 3 consecutive failures.
5. **Durable Checkpoints & Budget Guard:** Writes `scratch/mcq-audit/controlled-completion-checkpoint.json` after every batch wave and halts automatically when `spendUsd >= $1.882090` (`$0.203870` H5.4 baseline + `$1.678220` remaining approved priority allowance) or when all eligible tasks complete.
6. **Zero Paid Upgrades:** Uses existing `.env.gemini.local` free/standard key only; no quota upgrades or paid subscriptions purchased.
