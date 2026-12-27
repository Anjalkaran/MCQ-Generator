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

### Stage C — Academy 2.0 Production Cutover Prep & Data Migration (3–5 days)
- **Scope:** Reconcile & safely migrate staging-verified academic content (`syllabusMCQs`, `liveTestBank`, `Reasoning V2`, `examCycles`, `platformConfig/launchControls`, `syllabusAvailability/summary`) to `quizwiz-be479` with zero impact on existing users, legacy Pro entitlements (`isPro`, `proValidUntil`), and `bookInterestRequests`. Add `src/app/sitemap.ts` and route SEO metadata.
- **Dependencies:** Stage B complete; backup/snapshot of `quizwiz-be479`.

### Stage D — Remaining Feature Completion: India Post COD, Notifications & Translations (4–7 days)
- **Scope (Subject to Owner Confirmation):**
  1. Implement Cash on Delivery (COD) checkout option + India Post parcel/tariff/COD workflow if required for Bookstore launch.
  2. Implement automated notifications (WhatsApp/Email/FCM) for book availability, order dispatch, and exam alerts if required.
  3. Resume the `10,295` pending TA/HI translation tasks via `controlled-completion-checkpoint.json` as Gemini quota resets, and fill the `11` remaining IP syllabus gaps.
- **Dependencies:** Gemini API quota; owner decision on COD & notification providers.

### Stage E — Full Staging Final UAT & Controlled Production Release (2–3 days)
- **Scope:** Interactive Razorpay Test Mode checkout UAT, end-to-end mobile/desktop regression, zero-downtime `academy-v2` -> `master` release with tagged rollback (`prod-pre-academy-v2-<date>`), and post-deploy verification.

**Critical Path:** Owner Admin verification of `78371b69` → Owner Policy Decisions (GST, Refund, Launch Controls, COD) → Security Rules Promotion & Prod R2 Provisioning → Academic/Entitlement Data Migration → Final UAT & Production Cutover.
