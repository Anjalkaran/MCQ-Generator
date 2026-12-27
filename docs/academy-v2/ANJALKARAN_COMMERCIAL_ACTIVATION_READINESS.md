# ANJALKARAN — COMMERCIAL ACTIVATION READINESS

**Date:** 27 December 2026
**Branch:** `stage-h1/launch-prep`
**Commercial Suite (`verify-stage-d-commercial-workflows.ts`):** **ALL CHECKS PASS** (executed fresh under `firebase emulators:exec`)
**Live Activation Status:** **ALL SERVICES INACTIVE**

---

| Service | Technical Readiness | External / Financial / Legal / Owner Blocker | Status |
|---|---|---|---|
| Book Interest (`/book-request` + Admin CSVs) | Live & verified | None (already live) | **LIVE** |
| Complete Course Subscriptions | `8/8` unit + `3/3` upgrade/receipt PASS | Owner toggle `launchControls` from `COMING_SOON` | **INACTIVE** |
| Bookstore & Orders (`/bookstore`) | Staging `web:v28` verified (`409` oversell guard) | Owner final book catalog, pricing, stock, & launch toggle | **INACTIVE** |
| GST `TaxConfig` & Invoices | `tax-engine.ts` + sequential counters PASS | **Accountant approval** of GSTIN, HSN/SAC, & tax rules | **INACTIVE** |
| Refund Policy (`/refund-policy`, `/api/admin/refunds`) | Route (`HTTP 200`) & API verified | **Legal & owner approval** of final terms | **INACTIVE** |
| India Post Prepaid & COD (`india-post.ts`) | Sandbox & 11-state machine PASS | **CEPT onboarding & Nadhee ERP India Post credentials/COD contract** | **BLOCKED (EXTERNAL)** |
| Transactional Notifications (`transactional.ts`) | 11 events EN/TA/HI & consent guard PASS | **WhatsApp Business API & SMTP credentials** | **BLOCKED (EXTERNAL)** |
