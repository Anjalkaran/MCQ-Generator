# ANJALKARAN — STAGE D IMPLEMENTATION PLAN (C8)

**Prerequisites:** Owner approval of Stage C Gate; `13/13` commercial scope items are **`OWNER_SCOPE_APPROVED`** (`ANJALKARAN_OWNER_COMMERCIAL_SCOPE_APPROVAL_20261227.md`). Provisioning `anjalkaran-videos-prod`, accountant GST sign-off, owner refund copy sign-off, and commercial activation remain separately gated.

## Proposed Stage D Scope (Subject to Owner Confirmation)
1. **C1 / B2 Production Actions (If Approved):**
   - Deploy `hotfix/book-interest-mobile` (`a84de857`) to `anjalkaran-new` (`quizwiz-be479`) and verify `320px`–`1920px` live.
   - Provision `anjalkaran-videos-prod` R2 bucket, CORS, Secret Manager keys, and run non-draft pilot playback verification.
2. **India Post Automated Shipping, COD & Manual Fallback:**
   - Reuse existing `bookstoreConfig/shipping` & `bookOrders` schema (`src/lib/bookstore/`).
   - Add COD payment method option (server-verified eligibility, COD fee config, pending-COD order state) and India Post Parcel / Speed Post tracking/booking adapter with manual dispatch fallback.
3. **Transactional Notifications (WhatsApp & Email):**
   - Integrate owner-approved WhatsApp Business API & SMTP/transactional email provider for order confirmations, India Post tracking alerts, and `/book-request` availability notifications (respecting `consent === true`).
4. **GST, Tax Invoices & Refunds:**
   - Upgrade `src/lib/subscriptions/receipt-pdf.ts` to support owner-approved GSTIN, HSN/SAC, tax-inclusive/exclusive split, sequential invoice numbering, and credit notes, plus `/refund-policy` and `/terms` pages.
5. **Academy 2.0 Controlled Production Cutover:**
   - Backup `quizwiz-be479`, run `scripts/migrate-prod-to-academy-v2.ts --execute --confirm-execute --allow-prod-migration`, deploy `stage-c/academy-integration` to staging UAT, and cut over production with rollback tag `prod-pre-academy-v2-<date>`.
