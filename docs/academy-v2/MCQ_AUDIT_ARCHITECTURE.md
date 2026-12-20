# AUTOMATED MCQ AUDIT & ENRICHMENT ARCHITECTURE

## 1. Reuse of Existing Cloud Infrastructure
- **Database:** Firestore (isolated `anjalkaran-staging` for audit staging & batch review; read-only export from `quizwiz-be479`).
- **Compute:** Cloud Run Jobs (batch audit workers, scale-to-zero, zero idle cost) + Cloud Scheduler (IST schedules, paused until owner approval).
- **Secrets:** Google Cloud Secret Manager (server-side AI API key; never exposed to browsers).
- **Archive:** Private Cloudflare R2 (`academic-sources/` prefix for official PDF/HTML snapshots & checksums).
- **Admin UI:** Integrated inside existing **Admin → Assessments → Question Bank → AI Audit & Updates**.

## 2. Independent 8-Stage Verification Pipeline
1. Official evidence retrieval (checksum-cached).
2. Deterministic rule/amendment/arithmetic pre-check (**$0 AI cost**).
3. Retrieval-grounded correction or generation (prompt-injection isolated; source docs treated strictly as untrusted data).
4. Independent answer solver pass.
5. Source-to-answer citation verification.
6. Distractor & ambiguity check.
7. Trilingual parity validation.
8. Exact + normalized + semantic duplicate check.

## 3. Three Configurable Automation Modes
- **MODE 1 — Audit Only (Default Active):** Read-only analysis & reports.
- **MODE 2 — Automatic Correction & Generation (Staging Pilot):** Prepares `DRAFT` / `READY_FOR_APPROVAL` proposals for one-click batch approval.
- **MODE 3 — Controlled Autopilot (Locked OFF by default):** Eligible low-risk publishing only after staging acceptance and explicit owner enablement.
