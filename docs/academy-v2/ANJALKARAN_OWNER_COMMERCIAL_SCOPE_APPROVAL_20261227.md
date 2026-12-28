# ANJALKARAN — OFFICIAL OWNER COMMERCIAL SCOPE APPROVAL (2026-12-27)

**Approval Date:** 27 December 2026  
**Branch:** `stage-c/academy-integration`  
**Status:** Authoritative Commercial Scope Record (`OWNER_SCOPE_APPROVED`). Scope approval permits technical design, database schema prep, sandbox/mock integration, emulator/staging verification, and regression testing — **not** production deployment, live payments, real shipments, real notifications, or commercial activation.

---

## Approved Commercial Scope Decisions (13 / 13)

| # | Decision Item | Approval Status | Implementation / Activation Gate |
|---:|---|---|---|
| 1 | India Post automated shipping | **`OWNER_SCOPE_APPROVED`** | Stage D sandbox/API build; no real bookings. |
| 2 | Cash on Delivery (COD) | **`OWNER_SCOPE_APPROVED`** | Stage D build; no real COD bookings. |
| 3 | Manual shipping fallback | **`OWNER_SCOPE_APPROVED`** | Retained from `web:v28`. |
| 4 | Razorpay prepaid payments (Courses, Test Batches, Books) | **`OWNER_SCOPE_APPROVED`** | Test Mode until separate live authorisation. |
| 5 | Transactional WhatsApp notifications | **`OWNER_SCOPE_APPROVED`** | Sandbox/mock dispatch only; consent + dedup + retries; no marketing. |
| 6 | Transactional email notifications | **`OWNER_SCOPE_APPROVED`** | Sandbox/mock dispatch only; dedup + retries; no marketing. |
| 7 | GST & tax invoice configuration | **`OWNER_SCOPE_APPROVED`** | Configurable per product; **accountant approval required** before production activation. |
| 8 | Refund & cancellation policy | **`OWNER_SCOPE_APPROVED`** | Dedicated policy page & admin workflows; **owner approval required** before publishing terms. |
| 9 | Bookstore | **`OWNER_SCOPE_APPROVED`** | Complete technical development; **launch separately** (`COMING_SOON` until owner approval). |
| 10 | Complete Course | **`OWNER_SCOPE_APPROVED`** | Complete technical development; **launch separately** (`COMING_SOON` until owner approval). |
| 11 | Book Interest registration (`/book-request`) | **`OWNER_SCOPE_APPROVED`** | Continue live on `https://anjalkaran.in/book-request`. |
| 12 | Video infrastructure | **`OWNER_SCOPE_APPROVED`** | Cloudflare R2 Standard Storage (no Cloudflare Stream); prod provisioning gated on billable approval. |
| 13 | Commercial activation | **`OWNER_SCOPE_APPROVED`** | Separate owner approval required per offering. |
