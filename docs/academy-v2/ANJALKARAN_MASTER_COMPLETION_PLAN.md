# ANJALKARAN WEBSITE — MASTER COMPLETION PLAN

**Objective:** Bring Anjalkaran.in to full, unified production readiness across Academy 2.0, Examination Centre, Video Classroom, Bookstore, Payments, Logistics, and Central Admin without disrupting live students or `/book-request`.

---

## Recommended Implementation Sequence & Effort

### Stage A — Production Verification, Code Stabilisation & Baseline Protection (COMPLETED 2026-12-27)
- **Scope Completed:** Verified `https://anjalkaran.in/dashboard/admin?section=book-interest` with authenticated Admin session (`36` customers, `137` requests, 9 books × 3 languages, CSVs); resolved all `tsc --noEmit` and ESLint errors; removed `ignoreBuildErrors`/`ignoreDuringBuilds` from `next.config.js`; verified `npm run build` and `36/36` unit/regression tests; audited live `quizwiz-be479` & `anjalkaran-staging` rules.
- **Branch / Tag:** `stage-a/stabilisation`, tag `stage-a-baseline-9e1e3ae7`.

### Stage B — Emergency Security Remediation, Infrastructure & Integration (COMPLETED 2026-12-27)
- **B1 (Deployed & Verified):** Deployed unified `firestore.rules` (`7a272bd7-6d19-477c-8d64-fc6a217f1ce8`) and `storage.rules` (`d42d5055-0ac2-4644-b54e-751ce16fe9cb`) to `quizwiz-be479`; `41/41` emulator tests PASS; live production smoke tests & post-deployment UAT PASS.
- **B2–B5 (Prepared & Verified):** Prepared production R2 config (`ANJALKARAN_PRODUCTION_R2_CONFIGURATION.md`), fixed Book Interest mobile overflow & `SocialLinksSidebar` overlap + ported `78371b69` into Academy (`ANJALKARAN_BOOK_INTEREST_RESPONSIVE_UAT.md`), prepared commercial policy decision register (`ANJALKARAN_COMMERCIAL_POLICY_DECISION_REGISTER.md`), and verified strict build + `36` unit + `41` emulator tests.

### Stage C — Production Infrastructure Prep, Consolidation, Migration Rehearsal & SEO (COMPLETED 2026-12-27)
- **Scope Completed:** Prepared `hotfix/book-interest-mobile` (`a84de857`), consolidated Academy 2.0 on `stage-c/academy-integration` (`f00d74f7`), audited all `28` `quizwiz-be479` collections read-only, built & rehearsed `scripts/migrate-prod-to-academy-v2.ts` (`9` scenarios + idempotency + prod guard PASS), implemented `sitemap.ts` / `robots.ts` / canonical / JSON-LD, and recorded `ANJALKARAN_OWNER_COMMERCIAL_SCOPE_APPROVAL_20261227.md` (`13/13 OWNER_SCOPE_APPROVED`).

### Stage D — Commercial Modules, India Post Logistics, Notifications & Readiness (COMPLETED 2026-12-27)
- **Scope Completed (`stage-d/commercial-integration`):** Implemented India Post automated shipping & COD + manual fallback (`india-post.ts`, `/api/shipping/india-post`), transactional WhatsApp & email notifications (`transactional.ts`, `/api/admin/notifications`), configurable GST/invoice engine & refund/cancellation workflows (`tax-engine.ts`, `/api/admin/refunds`, draft `/refund-policy`), hardened `firestore.rules` for new collections, and verified strict build + Stage D commercial suite + `41/41` security emulator + `36/36` unit tests.

### Stage E — Staging Deployment, Mobile Hotfix, R2 Costing & Cutover Readiness (COMPLETED 2026-12-27)
- **Scope Completed (`stage-e/release-candidate` + `hotfix/book-interest-mobile` `36725aa3`):** Deployed Book Interest mobile hotfix to `anjalkaran-new` (`quizwiz-be479`, `8/8` viewports `320`–`1920px` PASS); deployed `web:v33` (`anjalkaran-staging-web-00033-gtf`) + `firestore.rules` to `anjalkaran-staging`; verified `61/61` security emulator checks, `32/32` staging responsive & SEO checks, live staging Test Batch Razorpay orders & webhooks, `36/36` unit tests, `9`-scenario migration rehearsal, and prepared verified R2 cost estimate (`$0.00–$1.97/month`, `$5.00/month` recommended limit). **Classification:** `CONDITIONALLY READY`.

### Stage F — Controlled Production Cutover (NEXT — Awaiting Stage E Owner Approval Gate)
- **Scope:** Execute `ANJALKARAN_STAGE_F_PRODUCTION_RELEASE_PLAN.md` upon owner approvals (`anjalkaran-videos-prod` R2, accountant GST, `/refund-policy`, interactive Razorpay sign-off, and external provider credentials if launching automated shipping/notifications).

### Stage E — Full Staging Final UAT & Controlled Production Release (2–3 days)
- **Scope:** Interactive Razorpay Test Mode checkout UAT, end-to-end mobile/desktop regression, zero-downtime `academy-v2` -> `master` release with tagged rollback (`prod-pre-academy-v2-<date>`), and post-deploy verification.

**Critical Path:** Owner Admin verification of `78371b69` → Owner Policy Decisions (GST, Refund, Launch Controls, COD) → Security Rules Promotion & Prod R2 Provisioning → Academic/Entitlement Data Migration → Final UAT & Production Cutover.
