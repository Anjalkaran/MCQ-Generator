# ANJALKARAN — COMMERCIAL POLICY DECISION REGISTER (B4 / UPDATED 2026-12-27)

**Scope Status:** **13 / 13 `OWNER_SCOPE_APPROVED`** (27 December 2026 — see `ANJALKARAN_OWNER_COMMERCIAL_SCOPE_APPROVAL_20261227.md`).  
**Launch Controls:** Complete Course (`COMING_SOON`), Printed Book Sales (`COMING_SOON`), `UPGRADE_POLICY.activeInProduction` (`false`). Zero GST rates, HSN/SAC codes, or unapproved legal policies are hardcoded or published.

| # | Policy / Feature Area | Scope Status | Technical State | Remaining External / Approval Gate |
|---:|---|---|---|---|
| 1 | India Post automated shipping | `OWNER_SCOPE_APPROVED` | Spec & Stage D plan ready | Implement sandbox/API + manual fallback in Stage D; no real bookings. |
| 2 | Cash on Delivery (COD) | `OWNER_SCOPE_APPROVED` | Spec & Stage D plan ready | Implement COD checkout & eligibility in Stage D; no real COD bookings. |
| 3 | Manual shipping fallback | `OWNER_SCOPE_APPROVED` | Staging verified (`web:v28`) | Production cutover with Bookstore. |
| 4 | Razorpay prepaid payments | `OWNER_SCOPE_APPROVED` | Test Mode API/webhook verified | Interactive Test Mode UAT; Live Mode requires separate approval. |
| 5 | Transactional WhatsApp notifications | `OWNER_SCOPE_APPROVED` | Spec & Stage D plan ready | Implement sandbox/mock dispatch + dedup/retry/consent in Stage D. |
| 6 | Transactional email notifications | `OWNER_SCOPE_APPROVED` | Spec & Stage D plan ready | Implement sandbox/mock dispatch + dedup/retry in Stage D. |
| 7 | GST & tax invoice configuration | `OWNER_SCOPE_APPROVED` | Receipt PDF (`PAYMENT RECEIPT`) | Build configurable tax/HSN/SAC engine; **accountant approval required**. |
| 8 | Refund & cancellation policy | `OWNER_SCOPE_APPROVED` | Spec & Stage D plan ready | Build policy page & admin workflows; **owner approval required** to publish. |
| 9 | Bookstore | `OWNER_SCOPE_APPROVED` | Staging verified (`web:v28`) | Complete & launch separately (`COMING_SOON` until owner approval). |
| 10 | Complete Course | `OWNER_SCOPE_APPROVED` | Staging verified (`web:v18`–`v19`) | Complete & launch separately (`COMING_SOON` until owner approval). |
| 11 | Book Interest registration | `OWNER_SCOPE_APPROVED` | **Production verified** (`/book-request`) | Preserve live; B3 mobile hotfix `a84de857` awaiting deploy approval. |
| 12 | Video infrastructure (Cloudflare R2) | `OWNER_SCOPE_APPROVED` | Staging verified (`web:v25`) | Provision `anjalkaran-videos-prod` upon billable resource approval. |
| 13 | Commercial activation | `OWNER_SCOPE_APPROVED` | Launch controls enforced | Separate explicit owner approval required per commercial launch. |
