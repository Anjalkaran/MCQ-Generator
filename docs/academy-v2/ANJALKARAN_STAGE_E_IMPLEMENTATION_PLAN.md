# ANJALKARAN — STAGE E IMPLEMENTATION PLAN (FINAL UAT & PRODUCTION CUTOVER)

**Prerequisites (Awaiting Owner / External Approvals):**
1. Approval to deploy C1 mobile hotfix (`hotfix/book-interest-mobile` `a84de857`) if needed ahead of full cutover.
2. Approval to provision `anjalkaran-videos-prod` R2 bucket & Secret Manager keys (B2/C2).
3. Accountant approval of `TaxConfig` (GST rates, HSN/SAC, GSTIN/exemption).
4. Owner approval of `/refund-policy` legal copy.
5. External provider credentials (India Post API + COD limits, WhatsApp Business API, transactional email SMTP/provider).
6. Interactive Razorpay Test Mode browser checkout sign-off.

## Stage E Execution Sequence
1. Deploy `stage-d/commercial-integration` to `anjalkaran-staging` for complete end-to-end staging UAT (all 20 workflows + failure modes).
2. Provision production R2 (`anjalkaran-videos-prod`) and Secret Manager secrets.
3. Run pre-cutover `gcloud firestore export` backup on `quizwiz-be479` and tag `prod-pre-academy-v2-<date>` on `master`.
4. Execute `scripts/migrate-prod-to-academy-v2.ts --project quizwiz-be479 --execute --confirm-execute --allow-prod-migration` and migrate staging-verified academic content.
5. Controlled production release of Academy 2.0 (preserving Test Batch live, Book Interest live, and Complete Course/Bookstore `COMING_SOON` until separate commercial activation approval).
