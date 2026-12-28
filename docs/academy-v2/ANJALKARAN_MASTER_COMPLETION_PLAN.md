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

### Stage F — Controlled Production Cutover Preparation (COMPLETED 2026-12-27 — `c08e6065`)
- **Scope Completed (`stage-f/cutover-prep`, baseline tag `stage-f-baseline-a2c46749`):** Closed Stage E (`36725aa3` live on `anjalkaran-new`), verified R2/Secret Manager pricing & `$5.00/month` monitoring threshold, added `2 GB`/`20 MB` upload size guard (`src/app/api/video/upload-url/route.ts`) and pilot gate (`src/lib/cutover/pilot-gate.ts`), verified `tsc`/`lint`/`next build` (`0` errors), `36/36` unit/regression tests, `61/61` security emulator checks, Stage D commercial checks, and `9`-scenario migration rehearsal.

### Stage H4 — Controlled MCQ-First Production Go-Live (`master` `296b4066` — COMPLETE, AT STABILIZATION REVIEW GATE)
- **Completed & Verified:** Verified ordinary non-pilot student Google Sign-In (`subasrishanmugasundaram@gmail.com`, `p69FdfIxfkZgLKfEEgCMf0UnU7k1`, `isAdmin: false`, `isPro: false`, `pilotLessonAllowedWhenPublicTrue: false`); tagged `prod-pre-h4-20261228` (`308a9ffc`); merged `stage-h1/launch-prep` into `master` (`d72d97ec`, flag disabled, rev `002`, smoke test PASS); activated `academyV2PublicEnabled: true` (`296b4066`, rev `anjalkaran-new-build-2026-12-28-003`); verified live HTTP endpoints, `1,593` users & `101` Pro entitlements preserved, `completeCourse`/`bookSales` `COMING_SOON`, and `A-EP001`/`B-MATH-EP002` kept pilot-only.
- **Deferred:** 10-minute video renewal test (`DEFERRED_TO_CLASSROOM_ACTIVATION_GATE`). **Next:** Stabilization review before any classroom video or commercial activation.
- **Completed & Verified:** Exported `quizwiz-be479` backup (`gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228`, `1.24 GB`); certified `41,847/41,847` doc restoration into isolated `h2-restore-cert` (`31` collections, deleted post-check); executed controlled additive migration (`1,593/1,593` users `academySchemaVersion: "2026.12.v1"`, `101/101` Pro users preserved, `45` Book Interest & `12,531` MCQ history preserved, `1` `platformConfig/launchControls` seeded, `0` errors, `100%` idempotent dry-run rerun); dry-run verified compensating rollback (`targetedUsersCount: 1593`).
- **Next (Stage H3 Public Launch Gate):** Owner classroom content approval, `academyV2PublicEnabled: true` + `master` merge authorization, and separate commercial activation approvals.
- **Completed & Verified:** Verified `shanmugasundaram.tsm@gmail.com` in `quizwiz-be479` Auth; provisioned `anjalkaran-videos-prod` (`WEUR`, `9/9 PASS`, `7/7` SHA-256 integrity PASS, `0.0696 GB / 10 GB`); bound 6 `R2_*` secrets (`RUNTIME` only) + least-privilege `secretAccessor` IAM; enforced server-side pilot gate (`11/11 PASS`, `academyV2PublicEnabled: false`); passed fresh `tsc`/`lint`/`build` (`0`), `36/36` unit, `61/61` security emulator, `16/16` viewports (`320`–`1366px`); deployed `anjalkaran-new-build-2026-12-27-008` (`b47822c9`, rollback `anjalkaran-new-build-2026-12-27-007`) with `A-EP001` & `B-MATH-EP002` private pilot lessons (`1080p`/`360p` + `.vtt` subtitles + position/speed/CC preservation).
- **Stage H Preparation Ready:** `ANJALKARAN_STAGE_H_READINESS_AUDIT.md`, `ANJALKARAN_CONTENT_PUBLICATION_READINESS_MATRIX.md`, `ANJALKARAN_STAGE_G_CLOSURE_REPORT.md`. **Public launch & all commercial services remain INACTIVE pending Stage H Owner Approval.**

**Critical Path:** Owner Admin verification of `78371b69` → Owner Policy Decisions (GST, Refund, Launch Controls, COD) → Security Rules Promotion & Prod R2 Provisioning → Academic/Entitlement Data Migration → Final UAT & Production Cutover.
