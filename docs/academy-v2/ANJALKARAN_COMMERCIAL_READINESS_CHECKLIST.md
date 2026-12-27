# ANJALKARAN — COMMERCIAL READINESS CHECKLIST (PREPARATION ONLY)

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Policy:** **ALL COMMERCIAL SERVICES REMAIN INACTIVE IN PRODUCTION.**

---

| # | Commercial Service | Technical Status | Unresolved Financial / Legal / External / Owner Dependencies | Activation Status |
|---|---|---|---|---|
| 1 | Complete Course Subscriptions | Implemented & `8/8` unit-verified (`course-catalog.ts`, `launchControls`) | Owner approval to switch `launchControls` from `COMING_SOON` to `OPEN`; IP course remains held | **INACTIVE** |
| 2 | Bookstore (`/bookstore`) | Implemented & staging-verified (`web:v28`, `409` oversell guard) | Owner approval of final printed book catalog, MRP/selling prices, stock counts, & launch toggle | **INACTIVE** |
| 3 | GST & `TaxConfig` (`tax-engine.ts`) | Implemented & Stage D verified | **Accountant approval** of GSTIN, HSN/SAC codes, CGST/SGST vs IGST rules, & sequential invoice prefix | **INACTIVE** |
| 4 | Refund & Cancellation Policy (`/refund-policy`, `/api/admin/refunds`) | Draft page & API implemented | **Legal & owner approval** of final refund/cancellation terms & window | **INACTIVE** |
| 5 | Razorpay Payment Gateway | Test Mode orders & webhooks verified; `quizwiz-be479` secrets present | Interactive Test Mode UAT sign-off; explicit owner approval to switch to Live Mode for new products | **GATED** |
| 6 | Order Management (`/dashboard/orders`) | Implemented & staging-verified (`web:v28`) | Dependent on Bookstore launch approval | **INACTIVE** |
| 7 | India Post Prepaid Shipping (`india-post.ts`) | Implemented & sandbox-verified (11-state machine, manual fallback) | Official **India Post API credentials**, contract ID, & tariff verification | **INACTIVE** |
| 8 | India Post COD (`codr_cod` / `CODVALUE`) | Implemented & unit-verified | Official **India Post COD contract**, maximum COD order cap, & reconciliation SOP approval | **INACTIVE** |
| 9 | Invoice & Receipt Generation | Sequential `invoiceCounters` & PDF receipt `3/3` unit-verified | Tied to Accountant `TaxConfig` approval & legal entity header sign-off | **INACTIVE** |
| 10 | Transactional Notifications (WhatsApp / Email) | Implemented (`transactional.ts`, 11 events EN/TA/HI, consent guard) | Approved **WhatsApp Business API** templates/credentials & **SMTP/Email provider** credentials | **INACTIVE** |
