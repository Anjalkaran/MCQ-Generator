# ANJALKARAN — STAGE F PRODUCTION RELEASE PLAN

**Status:** **STOPPED AT STAGE E FINAL OWNER APPROVAL GATE** — No Stage F actions executed.

## Pre-Stage F Owner & External Gates
1. **Production R2 Provisioning (E7/E12):** Approve creation of `anjalkaran-videos-prod` + Secret Manager entries (`$0.015/GB-month`, `$0` egress).
2. **Mobile Hotfix (E12, Optional Early Release):** Approve `hotfix/book-interest-mobile` (`a84de857`) rollout if deploying before full cutover.
3. **Accountant & Legal Sign-Offs (E6):** Approve `TaxConfig` (GSTIN, HSN/SAC, rates) and `/refund-policy` copy.
4. **Interactive Razorpay Test Mode & Live Mode Switch (E3):** Complete interactive browser checkout sign-off and configure Live Mode webhook/keys for new packages at cutover.
5. **External Providers (E4/E5):** India Post API credentials & COD limits; WhatsApp Business API & `anjalkaran.in` Email DNS/SMTP credentials (required only if launching automated Bookstore shipping/notifications immediately).

## Stage F Controlled Cutover Sequence
1. Tag `master` with `prod-pre-academy-v2-<YYYYMMDD>` and run `gcloud firestore export` backup on `quizwiz-be479`.
2. Provision `anjalkaran-videos-prod` R2 bucket, CORS, and Secret Manager secrets.
3. Execute `scripts/migrate-prod-to-academy-v2.ts --project quizwiz-be479 --execute --confirm-execute --allow-prod-migration` and reconcile counts.
4. Deploy `stage-e/release-candidate` to `anjalkaran-new` (`quizwiz-be479`), keeping `Complete Course: COMING_SOON`, `Printed Book Sales: COMING_SOON`, and `A-EP001: DRAFT` until separate commercial activation approval.
5. Run production smoke tests (Auth, legacy Pro, Test Batch, `/book-request`, `/dashboard/admin?section=book-interest`, `/sitemap.xml`, `/robots.txt`).
