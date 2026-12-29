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

### Stage H5 & H5.5 — Automated Translation Recovery, Verified Content Packages & Final Readiness (`master` `c7767099` + `stage-h5/content-readiness` + `release/h5-4-cdn-headers` `db52e599` — AT OWNER APPROVAL GATE)
- **Production Stabilization (`master`):** Activation `2026-12-28T17:55:55Z` (`task-6706` `55 17 * * *` running 24h/48h/72h checks; 72h completes `2026-12-31T17:55:55Z`; ~14h15m elapsed). Production `anjalkaran-new-build-2026-12-28-003` untouched.
- **Stage H5.5 (`stage-h5/content-readiness`):**
  - Built & scheduled persistent recovery worker (`24-run-translation-recovery-worker.ts`, `task-7043` `*/30 * * * *`, PID lockfile, `429`/`503`/`Retry-After` + circuit breaker, `$1.882090` ceiling, excluding `liveTestBank` & IP-only).
  - Fixed all `6` script-purity failures (`1,322 / 1,322` clean: `813` TA + `509` HI); translated `95 / 95` eligible legacy practice items (`+$0.009087`, `5` invalid quarantined, `1` IP-only deferred); cumulative AI spend `$1.626607 / $10.00`.
  - Reconciled `10,295` (`11,354 - 1,059`) vs `11,354` tasks: `1,322` done, **`3,249`** eligible non-formal remaining (`329` retry + `2,920` pending; est. `~$0.55` within `$1.677453` allowance), **`6,783`** `liveTestBank` excluded.
  - Prepared additive staging-to-prod release package & dry-run (`25-prepare-content-release-package.ts`: `1,322` ops, checksum `07abfb179a014874`, `0` conflicts, `0` prod writes) + withheld `release/h5-4-cdn-headers` (`db52e599`, `tsc`/`lint`/`build` PASS) pending 72h stabilization (`STAGE_H5_5_VERIFIED_RELEASE_PACKAGES_AWAITING_OWNER_APPROVAL`).
- **Completed & Verified:** Exported `quizwiz-be479` backup (`gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228`, `1.24 GB`); certified `41,847/41,847` doc restoration into isolated `h2-restore-cert` (`31` collections, deleted post-check); executed controlled additive migration (`1,593/1,593` users `academySchemaVersion: "2026.12.v1"`, `101/101` Pro users preserved, `45` Book Interest & `12,531` MCQ history preserved, `1` `platformConfig/launchControls` seeded, `0` errors, `100%` idempotent dry-run rerun); dry-run verified compensating rollback (`targetedUsersCount: 1593`).
- **Next (Stage H3 Public Launch Gate):** Owner classroom content approval, `academyV2PublicEnabled: true` + `master` merge authorization, and separate commercial activation approvals.
- **Completed & Verified:** Verified `shanmugasundaram.tsm@gmail.com` in `quizwiz-be479` Auth; provisioned `anjalkaran-videos-prod` (`WEUR`, `9/9 PASS`, `7/7` SHA-256 integrity PASS, `0.0696 GB / 10 GB`); bound 6 `R2_*` secrets (`RUNTIME` only) + least-privilege `secretAccessor` IAM; enforced server-side pilot gate (`11/11 PASS`, `academyV2PublicEnabled: false`); passed fresh `tsc`/`lint`/`build` (`0`), `36/36` unit, `61/61` security emulator, `16/16` viewports (`320`–`1366px`); deployed `anjalkaran-new-build-2026-12-27-008` (`b47822c9`, rollback `anjalkaran-new-build-2026-12-27-007`) with `A-EP001` & `B-MATH-EP002` private pilot lessons (`1080p`/`360p` + `.vtt` subtitles + position/speed/CC preservation).
- **Stage H Preparation Ready:** `ANJALKARAN_STAGE_H_READINESS_AUDIT.md`, `ANJALKARAN_CONTENT_PUBLICATION_READINESS_MATRIX.md`, `ANJALKARAN_STAGE_G_CLOSURE_REPORT.md`. **Public launch & all commercial services remain INACTIVE pending Stage H Owner Approval.**

**Critical Path:** Owner Admin verification of `78371b69` → Owner Policy Decisions (GST, Refund, Launch Controls, COD) → Security Rules Promotion & Prod R2 Provisioning → Academic/Entitlement Data Migration → Final UAT & Production Cutover.
