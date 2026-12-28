# Anjalkaran Academy 2.0 — Consolidated Launch Readiness & Status Report

## 1. Environment & Production Protection
- **Git Branch:** `academy-v2` | **Production (`quizwiz-be479` & `master`):** **100% UNTOUCHED**
- **Cloud Staging Live:** `https://anjalkaran-staging.web.app` (Cloud Run `anjalkaran-staging-web-00032-x5k`, `web:v32`, `asia-south1`, `min-instances=0`)
- **Restrictions Enforced:** Controlled Autopilot DISABLED; Amendment monitoring cron DISABLED (`12/12` sources reachable); Razorpay interactive testing ON HOLD; `A-EP001` strictly `DRAFT`; 263 legacy `reasoningBank` records archived read-only.

## 2. Actual Translation Progress & Remaining Queue
- **Eligible Canonical Inventory:** **`12,401`** (`10,953` existing canonical MCQs + `1,448` accepted `MODEL_QUESTION`s; **`2`** quarantined numerical-limit items excluded).
- **Complete English MCQs:** **`12,401`** (100%)
- **Complete Verified Tamil MCQs:** **`5,571`** (`4,847` reused complete + `724` newly completed/pilot; plus `2,260` valid TA missing explanation only)
- **Complete Verified Hindi MCQs:** **`5,824`** (`5,489` reused complete + `335` newly completed/pilot; plus `2,990` valid HI missing explanation only)
- **Complete Trilingual MCQs (`EN + TA + HI`):** **`4,593`**
- **Reused Valid Production Variants:** **`15,465`** (`TRANSLATION_MIGRATION_MAPPING.json`, `$0.00` AI cost)
- **Newly Completed Balanced Translations (Controlled Completion):** **`1,059`** (`+180` in `task-3209` balanced TA/HI continuation)
- **Remaining Provider-Blocked Eligible Tasks:** **`10,295`** (preserved in `scratch/mcq-audit/controlled-completion-checkpoint.json` for resumption when Gemini quota resets).

## 3. Provider Health & Actual Cumulative Expenditure
- **Provider Health (Latest Probe & Execution):** `gemini-3.5-flash` is `HTTP 429` (quota exhausted); `gemini-3.5-flash-lite` processed `+180` balanced TA/HI items at `HTTP 200` before hitting `HTTP 429` (`CIRCUIT_OPEN_ALL_MODELS` clean exit).
- **Actual Cumulative Academic AI Expenditure (Cap: `$10.00 USD`):** **`$1.554973 USD`** (`$1.412886` Phase 5/5A/6/Pilot + `$0.142087` Controlled Completion stage of `$3.00` stage cap; **`$8.445027 USD`** remaining overall).

## 4. Academic Verification & Blockers
- **Reasoning V2:** **`1,000`** canonical (`3,000` EN/TA/HI variants, `A:256/B:239/C:245/D:260`, 50 Venn & 24-orientation 3D cube verified, `401/400/409` exam attempt ownership, server-side scoring, zero nested `stepDeg` leakage).
- **Phase 5/5A/6 Academic Audit:** `10,953` canonical processed; `614` unique Tier-2 verified; `28` reconciled corrections (`FINAL_MCQ_CORRECTION_REGISTER.json`); `0` unresolved exceptions; `250/250` Deterministic Arithmetic PASS; Post Office Act 2023, CCS Conduct Rule 13(2), CCS CCA Rules 10(6)/15(2)/FR53+DA, POSA 2019, KVP, MSSC, and POLI Rule 58 statutory defects corrected.
- **Academic Blockers:** **`1,793`** existing `SOURCE_UNAVAILABLE` canonical questions remain honestly unverified pending official sources (never counted as verified); **`2`** quarantined `MDL-P6W-0127`/`0130` drafts; **`10,295`** pending translation tasks (mitigated in UI via honest English fallback indicators).

## 5. Admin Functional Verification (`anjalkaran-staging.web.app`, `web:v13`)
- **Simplified 6-Category Navigation & 4 Quick Actions (`Upload Video Class`, `Upload Study Material`):** **PASS** (`verify-v12-consolidated-staging.mjs` `6/6 PASS`)
- **Student & Subscription Management:** **PASS** (`task-3177`)
- **Video Class Upload & Library (`?section=video-classes`):** **PASS** (`task-3188`, `task-3177`)
- **Study Material Upload & Library (`?section=study-material`):** **PASS** (`task-3188`)
- **Syllabus Management (`?section=syllabus`):** **PASS** (`task-3188`)
- **Question Bank, Reasoning (`1,000`) & AI Audit (`10,953`):** **PASS** (`task-3188`, `task-3142`)
- **Examination Management (Test Series / Daily / Weekly):** **PASS** (`task-3158`)

## 6. Student Functional Verification (`360 × 800` Mobile & `1366 × 768` Desktop)
- **All 12 Student Checks (`26-final-admin-student-readiness-qa.mjs`):** **12 / 12 PASS (`0px` overflow, `0` page errors)** across Dashboard, Video Classes, Study Materials, Topic-Wise Practice, Syllabus-Wise Tests, Daily Practice, Live Tests, Reasoning V2 Studio, Bookmarks, Incorrect-Answer Review (`/dashboard/mistakes`), Progress Tracking (`/dashboard/performance`), and Desktop 1366px Trilingual Practice.
- **All 4-Exam E2E Student Verification (`web:v16`, `31-e2e-all-4-exams.mjs` + `32-e2e-ip-only.mjs`):** **5 / 5 PASS (`0px` overflow, `0` page errors)**:
  - **MTS** (`PO Guide Part I` → `Organization of the Department` → Practice MCQs `/quiz/5ZJheen8MabXlciNram6`)
  - **POSTMAN** (`Paper-II Vol VII` → `Mail Abstract` → Practice MCQs `/quiz/G28UkKpAmjdwGpk15zhU`)
  - **PA** (`Reasoning and Analytical Ability` → `/dashboard/reasoning-test`, `1,000` Qs)
  - **IP** (`The Post Office Act, 2023` → Practice MCQs `/quiz/ffNGPhzYqEQ647dAIEgO`)
  - **IP Descriptive** (`Noting in approx. 200 words` → Interactive Exercise + Model Answer verified)
- **28 Corrections & Unique Canonical Staging Inventory:** Reconciled all **28 / 28** entries (`14` `CORRECTED`, `3` `VERIFIED_HISTORICAL`, `9` `ALREADY_CORRECT` incl. `registerIndex 26` DIGIPIN cited to March 2025 DoP Technical Doc, `2` `EXCLUDED`); **`3,637`** unique `syllabusMCQs` (`6,062` open-practice total), **`111`** `liveTestBank` docs (`6,096` unique `FORMAL_EXAM_RESERVED`), **`1,406 / 1,448`** accepted `MODEL_QUESTION`s released (including **`250 / 250`** deterministic arithmetic `MDL-P6A-*`; `13` deduplicated; `29` unmatched specialized items retained in `DRAFT`; `2` quarantined), **`0`** Unicode defects in staging `syllabusMCQs`, and **`12`** genuine IP content gaps documented in `SYLLABUS_TOPIC_COVERAGE_MATRIX.md`.
- **Live Formal Examination Verification (`web:v17`, `35-verify-formal-exam-staging.mjs`):** **8 / 8 PASS** across `/api/reasoning/exam-paper` + `/api/reasoning/exam-score` and `/api/exam/start` + `/api/exam/submit` (including `src/middleware.ts` staging Bearer-auth allowlist fix), verifying `401` unauthenticated rejection, zero pre-submission answer leakage, server-side scoring with corrected `liveTestBank` answer keys (`₹1,00,000`, `Rs.9 lakh`), and `409` duplicate submission protection.

## 7. Payment, Video Classroom & Release/Rollback Readiness
- **Video Classroom Readiness:** Cloudflare R2 private bucket (`anjalkaran-videos-staging`), short-lived signed GET/PUT URLs, HTTP Range seeking, atomic two-device enforcement, and subscription entitlement verified (`A-EP001` preserved as `DRAFT`).
- **Payment Testing Readiness:** Razorpay test-mode webhook endpoint (`bypassing Basic Auth with mandatory HMAC signature verification`) configured and ready; interactive payment testing remains on hold per owner restriction.
- **Production Release & Rollback Readiness:** Versioned release promotion & rollback (`rel-v12-staging-demo`: `10/10` promote → select → `10/10` rollback to `DRAFT`) verified; `quizwiz-be479` & `master` remain 100% isolated and untouched pending final owner sign-off.

## 8. Approved Course Pricing, Subscriptions & Razorpay Integration (`web:v18`)
- **Authoritative Course Pricing Master (`src/lib/subscriptions/course-catalog.ts`, `v2026.12.v1`):** Implemented all **14 approved packages** in integer paise (`INR`, one-time payments, zero recurring billing):
  - **7 Complete Courses (Exam-Cycle Validity, Full Videos + Study PDFs + All Tests):** `complete_mts` (`199900`), `complete_postman` (`249900`), `complete_pa` (`349900`), `complete_postman_mts` (`299900`), `complete_pa_mts` (`399900`), `complete_pa_postman` (`449900`), `complete_pa_postman_mts` (`499900`).
  - **7 Test Batches (90-Day Fixed Validity, MCQs + Topic/Syllabus/Mock/Daily/Weekly/PYQ Tests; NO Videos/Premium PDFs):** `test_mts` (`19900`), `test_postman` (`24900`), `test_pa` (`39900`), `test_postman_mts` (`34800`), `test_pa_mts` (`49800`), `test_pa_postman` (`54800`), `test_pa_postman_mts` (`64700`).
  - **Inspector of Posts (IP) Hold:** Displayed as **Coming Soon** and strictly blocked server-side (`IP_COURSE_COMING_SOON`) in `/api/payment/create-order` and `resolveApprovedPackage`.
- **Legacy Production Compatibility (`quizwiz-be479` Read-Only Inventory):** Production `users` documents use `['examCategory', 'isPro', 'proValidUntil', 'subscribedCategory']` (`MTS`/`POSTMAN`/`PA`, no `examEntitlements`/`planTier`). `src/lib/subscriptions/entitlements.ts` preserves 100% of legacy Pro subscribers' contractual benefits & expiries (`LEGACY` status in Admin) while enforcing strict per-exam isolation for new packages.
- **Examination-Cycle Validity & Postponement (`examCycles` + `/api/admin/subscriptions`):** Independent `MTS`, `POSTMAN`, `PA` cycles (`UPCOMING_TBA` displays `"Valid until the applicable examination. Examination date to be announced."`); Admin cycle updates sync active Complete Course expiries with mandatory audit logs (`subscriptionAuditLogs`).
- **Razorpay Test Mode & Server-Side Hardening (`create-order`, `verify`, `webhook`, `activation.ts`):** Immutable purchase snapshots persisted in `paymentOrders/{orderId}` before checkout; tampered amounts (`TAMPERED_AMOUNT`) and invalid packages rejected; `refund.processed` revokes only the refunded payment's entitlements without affecting unrelated courses.
- **Verification Results (`web:v18`):**
  - **Pricing & Entitlement Regression (`37-verify-pricing-and-entitlements.ts`):** **8 / 8 PASS** (all 14 paise amounts, combo/deselection, IP block, PA-only isolation, Test Batch video/PDF block, independent cycle expiries & postponement, legacy Pro + mixed entitlements, refund isolation).
  - **Live Cloud Staging Order & Security Verification (`38-verify-pricing-staging-e2e.mjs --api-only`):** **19 / 19 PASS** (all 14 live Razorpay Test Mode orders verified in exact paise, `IP_COURSE_COMING_SOON` 400, `INVALID_PACKAGE` 400, `TAMPERED_AMOUNT` 400, `[SIMULATED]` signed webhook activation + idempotent replay + refund isolation).
  - **Headless Browser UI Screenshots:** Blocked by intermittent outbound `ERR_CONNECTION_TIMED_OUT` from the local Windows host to Firebase Hosting/Firestore WebChannel; interactive UI & live Razorpay Test Mode checkout remain open for owner acceptance on `https://anjalkaran-staging.web.app/dashboard/upgrade` and `/dashboard/admin?section=subscriptions`.
- **Pending Owner Policy Decisions Before Production:** (1) GST / tax treatment & invoice format, (2) final refund window rules, and (3) activation approval for the prepared standalone Test Batch → Complete Course upgrade policy (`MTS ₹1,800`, `POSTMAN ₹2,250`, `PA ₹3,100`, currently `active: false`).

## 9. Approved Business Policies, Course Upgrades & Payment Receipts (`web:v19`)
- **Approved Upgrade Policy (`UPGRADE_POLICY`, `v2026.12.upgrade.v1`, Active in Staging Only):** Replaced `UPGRADE_POLICY_DRAFT` in `src/lib/subscriptions/course-catalog.ts` and implemented server-authoritative upgrade calculation, transactional credit reservation (`creditReservations/{orderId}`), consumption, and release on failure (`src/lib/subscriptions/upgrades.ts`, `/api/payment/upgrade-quote`, `/api/payment/create-order`). Production activation remains gated on final owner approval (`activeInProduction: false`).
- **All 7 Standard Upgrade Calculations Verified Live (`web:v19`):**
  - Standalone: `MTS` `₹1,800` (`180000` paise), `POSTMAN` `₹2,250` (`225000`), `PA/SA` `₹3,100` (`310000`).
  - Combined: `POSTMAN + MTS` `₹2,651` (`265100`), `PA/SA + MTS` `₹3,501` (`350100`), `PA/SA + POSTMAN` `₹3,951` (`395100`), `All 3` `₹4,352` (`435200`).
- **Combined-to-Partial Credit Allocation (`allocateCombinedTestBatchCreditPaise`):** Integer paise proportional allocation by standalone Test Batch weights (`MTS: 199`, `POSTMAN: 249`, `PA: 399`) guarantees cumulative allocated credits never exceed net eligible payment (e.g. `POSTMAN + MTS` `₹348` -> `MTS ₹154.58` + `POSTMAN ₹193.42`; `All 3` `₹647` -> `MTS ₹152.01` + `POSTMAN ₹190.20` + `PA ₹304.79`), preserving remaining credit for un-upgraded exams.
- **Downloadable Payment Receipts (`/api/payment/receipt`, `src/lib/subscriptions/receipt-pdf.ts`):**
  - Generates clean A4 PDFs using `jspdf` with Academy branding (`#0F172A`, `#D62927`, `#E8B529`, `#15803D`), strictly labeled **`PAYMENT RECEIPT`** (never "GST Tax Invoice"; zero invented GSTIN/tax rates).
  - Enforces student ownership / Admin RBAC (`401` unauth, `403 UNAUTHORIZED_RECEIPT_ACCESS`) and rejects incomplete/unverified legacy records (`400 RECEIPT_UNAVAILABLE_INCOMPLETE`). Sample generated at `docs/academy-v2/SAMPLE_PAYMENT_RECEIPT.pdf`.
- **Existing Refund Policy & Legacy Protection:** Repository inspection confirmed only `/privacy` (`src/app/privacy`) exists with **no published refund policy page** in the codebase; no unapproved refund terms were invented, and refund handling remains preserved subject to legal review. Legacy Pro subscribers (`isPro`, `proValidUntil`, `subscribedCategory`) do not receive automatic monetary upgrade credit and retain 100% of their original benefits and expiries.
- **Verification Results (`web:v19`):**
  - **Local Unit & Receipt PDF Suite (`37` + `39`):** **11 / 11 PASS** (14 package paise, combo/deselection, IP block, PA-only isolation, Test Batch video/PDF block, cycle expiries/postponement, legacy + mixed entitlements, refund isolation, 7 upgrade formulas, partial allocation, `%PDF-` receipt generation).
  - **Live Cloud Staging Upgrade, Credit Security & Receipt QA (`40-verify-business-policies-staging.mjs`):** **18 / 18 PASS** (all 7 upgrade quotes, `TAMPERED_AMOUNT` 400, `IP_COURSE_COMING_SOON` 400, transactional reservation `180000`, double-credit block, `[SIMULATED]` `payment.failed` reservation release, `[SIMULATED]` `payment.captured` activation, `401` unauth receipt, `200` `%PDF-` receipt, `TEST_BATCH_EXPIRED` rejection, `CROSS_ACCOUNT_PAYMENT_DENIED`, `403` cross-account receipt).
- **Browser Connectivity Investigation (§16):** Diagnosed intermittent `ERR_CONNECTION_TIMED_OUT` / `UND_ERR_CONNECT_TIMEOUT` as a local Windows host outbound TCP/IPv6 timeout to `172.217.x.x:443` / `anjalkaran-staging.web.app` (not a deployed app defect; `src/lib/firebase.ts` already uses `experimentalForceLongPolling: true`). Deployed UI visual review & interactive Razorpay Test Mode checkout remain pending at the **Owner Acceptance Gate** alongside GST/invoice format and legal refund policy confirmation.

## 10. Existing Leaderboard Audit & Competitive Ranking Integration (`web:v20`)
- **Existing Leaderboard Audit Findings:**
  - Reused existing `/dashboard/leaderboard` route, `LeaderboardClient` structure, and Progress navigation integration (`app-sidebar.tsx`, `mobile-bottom-nav.tsx`, `past-live-test-card.tsx`).
  - Identified and resolved 5 legacy defects in `getUnifiedLeaderboardsAdmin` / `getLiveTestLeaderboardDataAdmin`: (1) scanning up to 10,000 `mcqHistory` rows & all `users` per page load, (2) counting repeated attempts & easy-question farming, (3) taking `userBest` instead of first competitive attempt, (4) lacking `Asia/Kolkata` Weekly/Monthly/All-Time period boundaries & minimum participation thresholds, and (5) lacking privacy opt-out / alias sanitization and premature scheduled test closure guards.
- **Implemented Ranking Formula (`src/lib/leaderboard/ranking-engine.ts`, `RANKING_FORMULA_VERSION: 2026.12.rank.v1`):**
  - **Practice Ranking (0–1,000 pts):** `50%` First-Attempt Accuracy (max 500 pts) + `30%` Comparable Mock & Scheduled Test Performance (max 300 pts; missing mock tests do not fabricate 0% accuracy) + `10%` Learning Consistency (distinct IST active days vs target: `weekly: 5`, `monthly: 15`, `all_time: 30`) + `10%` Unique Question Completion (distinct first-attempt stems vs target: `weekly: 100`, `monthly: 300`, `all_time: 500`).
  - **Minimum Eligibility Thresholds:** `weekly` (`>= 20` unique Qs & `2` sessions), `monthly` (`>= 50` unique Qs & `5` sessions), `all_time` (`>= 100` unique Qs & `10` sessions).
  - **Competitive Examination Ranking:** First eligible attempt only per user; deterministic tie-breaking (`score DESC -> accuracy DESC -> wrongCount ASC -> duration ASC -> takenAt ASC`); percentile + premature closure guard (`RESULTS_PENDING_TEST_CLOSURE` before `endTime`).
  - **Cost-Efficient Architecture (`src/lib/leaderboard/server-rankings.ts`):** Incremental cached summaries in `leaderboardSummaries/{exam}_{periodKey}` updated non-blockingly on `/api/exam/submit`, preserving historical periods, with paginated retrieval (`GET /api/leaderboard`, `GET /api/leaderboard/test`, `POST /api/leaderboard/preferences`) and zero AI calls.
- **Student Privacy & UI:** Excludes `ADMIN_EMAILS`, `isAdmin`, `disabled`, and `isSyntheticQa` accounts; strips email/phone/employee IDs (`buildPublicDisplayName`); supports `rankingOptOut` + `publicDisplayName` while preserving personal stats; integrated `<CompactRankSummary />` into `/dashboard` and `/dashboard/performance` with EN/TA/HI labels.
- **Verification Results (`web:v20`):**
  - **Unit & Anti-Manipulation Suite (`42-verify-leaderboard-unit.ts`):** **4 / 4 PASS** (IST period boundaries, 1-question & repeat-attempt anti-farming + exam isolation, competitive first-attempt + tie-breaking + percentile, privacy alias & Admin/QA exclusion).
  - **Live Cloud Staging `web:v20` QA (`43-verify-leaderboard-staging.mjs`):** **8 / 8 PASS** (`MTS` weekly / `POSTMAN` monthly / `PA` all-time isolation with zero PII, `IP_RANKING_HOLD` 400, PII alias rejection 400, privacy opt-out 200, premature test closure guard `RESULTS_PENDING_TEST_CLOSURE`, competitive first-attempt-only `firstScore: 14`).
  - **Visual Screenshots Note:** Local Windows outbound headless Chromium `ERR_CONNECTION_TIMED_OUT` limitation noted in §16 applies to live browser screenshot capture; deployed `web:v20` UI on `/dashboard/leaderboard`, `/dashboard/performance`, and `/dashboard` is ready for owner visual acceptance.

## 11. P0 Learn by Topic Availability Regression Resolution (`web:v21`)
- **Confirmed Root Cause:**
  1. `getSyllabusMCQs()` (`src/lib/firestore.ts`) downloaded all **202** large `syllabusMCQs` documents (~20+ MB total after the full MODEL_QUESTION & arithmetic release) in a single client-side Firestore query inside `getDashboardData()`, silently catching timeouts/errors and returning `[]` with no error state.
  2. `syllabus-explorer.tsx` treated `hasAny === false` as `"Coming Soon"` without separating **Content Availability** from **Student Entitlement** (`Upgrade Required`), **Loading**, or **Retrieval Failure** (`Unable to Load` + Retry).
- **Permanent Fix Implemented:**
  - Created `src/lib/syllabus/topic-availability.ts` (independent evaluation of MCQs, Videos, Notes, PYQs, Reasoning V2, and IP Descriptive; strict separation of availability vs entitlement; English fallback when TA/HI translations are missing; distinct `LOADING`, `ERROR`, `COMING_SOON`, `LOCKED`, `START`, `CONTINUE`, `COMPLETED` states).
  - Created lightweight server endpoint `GET /api/syllabus/availability` (`src/app/api/syllabus/availability/route.ts`, ~24.8 KB cached summary vs 20+ MB) and wired it into `syllabus-explorer.tsx` and `topic-hub-modal.tsx` with Retry error handling.
- **Verified Live Staging Counts (`web:v21`, `46-verify-syllabus-availability-staging.mjs`):**
  - `Organization of the Department` (`MTS-PA-S1-T1`): **180 MCQs**
  - `Type of Post Offices` (`MTS-PA-S1-T2`): **72 MCQs**
  - `Business Hours` (`MTS-PA-S1-T3`): **29 MCQs**
  - `Payment of postage, stamps and stationery` (`MTS-PA-S1-T4`): **97 MCQs**
  - `General rules as to packing, sealing and posting...` (`MTS-PA-S1-T5`): **77 MCQs**
  - **4-Exam Blueprint Availability:** `MTS` **25/25**, `POSTMAN` **58/60**, `PA` **20/20**, `IP` **60/71** (**163/176** accessible).
- **12-Case Regression Suite (`45-verify-topic-availability-regression.ts`):** **12 / 12 PASS** (MCQs-only, videos-only, notes-only, all resources, no resources, unpublished drafts only, available-but-restricted -> `Upgrade Required`, missing TA/HI English fallback, loading state, retrieval failure -> `Unable to Load`, Reasoning V2, IP descriptive).
- **Browser Acceptance Note:** Local Windows headless Chromium outbound `ERR_CONNECTION_TIMED_OUT` prevents automated local browser screenshots; owner visual verification of `Learn by Topic -> Post Office Guide Part I` on `https://anjalkaran-staging.web.app` (`web:v22`) is ready.

## 12. Final Topic Availability, Performance & Coverage Reconciliation (`web:v22`)
- **Coverage Diff Reconciled (`163/176` -> `165/176`, `93.75%`):**
  - **POSTMAN (`58/60` -> `60/60`, 100%):** `Head Postman` (`POSTMAN-1-1-0`, `Postal Manual Volume VI - Part III`) and `Stamps and Seals` (`POSTMAN-1-2-0`, `Postal Manual Vol. VII`) were ALREADY populated in `anjalkaran-staging/syllabusMCQs` (`4` docs each) and accessible in `SyllabusExplorer`; the earlier `46` verification script had checked `tid=""` for string blueprint topics instead of `${exam}-${partIdx}-${secIdx}-${tIdx}`.
  - **IP (`59/71` -> `60/71`, 84.51%):** `POLI Rules 2011 (SANKALAN)` gained genuine availability from the `1,406 / 1,448` `MODEL_QUESTION` release, reducing genuine IP content gaps from `12` to **`11`**.
  - **MTS (`25/25`, 100%) & PA (`20/20`, 100%):** Unchanged at 100%.
- **Permanent Performance & Cache Hardening (`src/lib/firestore.ts`, `src/lib/syllabus/availability-server.ts`, `/api/syllabus/availability`):**
  - Removed `getSyllabusMCQs()` from `getDashboardData()` so dashboard initialization no longer downloads 20+ MB of full `syllabusMCQs` blobs; full question content loads only when starting an authorised practice session.
  - Added deduplicated stem counting (`buildDeduplicatedAvailabilitySummary`) + Firestore summary cache (`syllabusAvailability/summary`) + in-memory cache + automatic invalidation (`invalidateSyllabusAvailabilityCache`) on MCQ upload/admin refresh.
  - **Measured Live Performance (`web:v22`):** Cold `GET /api/syllabus/availability`: `200 (recomputed)` in `15,833 ms` (`22,900 bytes`, `deduplicated=true`); Warm `GET`: `200 (memory)` in **`374 ms`**; zero answer/question leakage.
- **Final Reconciled Academic Inventory:** `14` corrected / `3` verified historical / `9` already correct / `2` excluded (`28/28` register entries); `1,406 / 1,448` new `MODEL_QUESTION`s released (`250/250` deterministic arithmetic, `13` deduplicated, `29` unmatched `DRAFT`, `2` quarantined); `12,401` EN / `5,571` TA / `5,824` HI / `4,593` trilingual (`10,295` remaining translation tasks); `11` remaining IP syllabus gaps.
- **Mandatory Release Regression Gate (`45-verify-topic-availability-regression.ts` + `46-verify-syllabus-availability-staging.mjs`):** **17 / 17** unit/security/boundary checks PASS + **100%** live `web:v22` cold/warm cache & 4-exam coverage checks PASS.

## 13. Admin Video Class Upload & Management (`web:v25`, Commit `a181297b`)
- **Existing Functionality Reused & Upgraded:**
  - `src/components/admin/video-class-management.tsx`, `/api/video/upload-url`, `/api/video/verify-object`, `/api/video/playback-token`, `src/lib/video/r2-client.ts`, `src/lib/syllabus/availability-server.ts`, and preserved BRAG Studio manifest import (`A-EP001` remains strictly `DRAFT`).
- **Exact Admin Navigation Path & Direct URL:**
  - **Navigation Path:** `Admin Dashboard → Learning Content → Video Class Management` (plus `Upload Video Class` quick action and `Settings → Storage Management`).
  - **Direct Admin URL:** `https://anjalkaran-staging.web.app/dashboard/admin?section=video-classes`
- **Admin Upload, Multi-Exam Reuse & Library Upgrades:**
  - Added quick status tabs (`Video Class Library`, `Published Classes`, `Draft Classes`, `Archived Classes`), `Upload Video Class`, and `Import BRAG Manifest`.
  - Added **Subtopic**, **Lesson Display Order**, **Additional Mapped Syllabus Topics** (multi-exam reuse without duplicating physical R2 files), and **Independent Per-Language Publication Status** (`PUBLISHED` / `DRAFT` / `ARCHIVED`).
  - Upgraded direct private R2 upload with **uploaded / total bytes** (`formatBytes(uploadedBytes) / formatBytes(fileSizeBytes)`), **Cancel** (`xhr.abort()`), **Retry**, **duplicate file guard**, server-side `verify-object` **non-zero size & permitted MIME validation**, and **safe cleanup** (`DELETE /api/video/verify-object` checks shared lesson references before deleting R2 objects).
  - Upgraded Library cards to display **Thumbnail**, **Duration**, **File Size**, **Upload/Updated Date**, **Exam & Topic Mappings**, **Per-Language Status**, and **Replace Video** (preserving lesson ID & student viewing history), plus automatic `/api/syllabus/availability` cache invalidation on publish/unpublish/archive/delete.
  - Added `GET /api/video/storage-usage` and `R2StorageStatusCard` displaying live R2 bucket usage (`0.1962 GB`, `12` objects, `OK` — `7/9/10 GB` thresholds).
- **Live Cloud Staging Verification (`web:v25`, `anjalkaran-staging-web-00025-b5z`, `scripts/verify-admin-video-upload-staging.mjs`):**
  - **Storage Usage API:** `401` unauthenticated, `200` Admin (`0.1962 GB`, `12 objects`, `OK`).
  - **Upload, Abort & Retry + Thumbnail/Subtitle:** Interrupted upload aborted cleanly; `1.52 MB` BRAG Studio MP4 (`ANJALKARAN_A_EP001_SHORT2_ACT2023_RULES2024_TA.mp4`) retry upload + `verify-object` + `206` Range preview PASS; thumbnail & `.vtt` subtitle upload + verification PASS. *(Note: `65.38 MB` masterclass upload exceeded the 7-minute local uplink timeout on this Windows host; `65.38 MB` / `60.78 MB` / `59.68 MB` A-EP001 objects were previously verified on R2 in `115_R2_TRILINGUAL_UPLOAD_EVIDENCE.json`.)*
  - **Student Playback & Seeking:** `DRAFT` blocked (`403 LESSON_UNPUBLISHED`); `PUBLISHED` multi-exam lesson invalidated availability cache (`videoCount 2 -> 3`); student signed R2 playback URL verified with HTTP `206` seeking (`bytes=524288-525311`); unpublish immediately blocked playback (`403`).
  - **Subscription Access Verification:** Free (`403`), Test Batch (`403`), Expired (`403`), Cross-Exam PA-only (`403`), Legacy Pro MCQ-only (`403`), Legacy Premium (`200`), and Complete Course MTS (`200`) all verified against live staging.
  - **Browser Screenshots Note:** Automated headless Chromium capture of the live staging Upload Form and Video Library remains blocked on this Windows host by outbound `Timeout 20000ms` to `anjalkaran-staging.web.app/auth/login`; owner visual review is ready at `https://anjalkaran-staging.web.app/dashboard/admin?section=video-classes`.

## 14. Integrated E-Commerce Bookstore (`web:v28`, Commit `de8a430f`)
- **Public & Customer URLs:**
  - **Public Bookstore:** `https://anjalkaran-staging.web.app/bookstore`
  - **Product Detail:** `https://anjalkaran-staging.web.app/bookstore/[id]`
  - **Cart & Checkout:** `https://anjalkaran-staging.web.app/bookstore/checkout`
  - **My Book Orders & Tracking:** `https://anjalkaran-staging.web.app/dashboard/orders` (linked from Profile & Bookstore)
  - **Admin Bookstore Management:** `https://anjalkaran-staging.web.app/dashboard/admin?section=bookstore` (`Admin Dashboard → Learning Content → Bookstore Management`)
- **Implemented Architecture & Isolation:**
  - **Strict Separation from Course Entitlements:** `BOOK_ORDER` Razorpay orders (`create_order` / `verify` / `webhook`) and `commitBookOrderPayment` NEVER modify `users/{uid}.examEntitlements`, `isPro`, or course subscriptions; course refunds NEVER alter `bookOrders`. Existing 14 course prices remain untouched.
  - **Public Storefront & Product Pages:** Browse without subscription across 10 default categories + Admin custom categories, search, language, price, and availability filters, EN/TA/HI labels, cover gallery, sample PDF preview, MRP/Selling Price/savings, and zero fabricated ratings or sales counts.
  - **Cart, Indian Address & Transactional Inventory:** Persistent `localStorage` cart (`src/lib/bookstore/cart.ts`), 6-digit Indian PIN & 10-digit mobile validation, server-authoritative totals/coupons/shipping (`src/lib/bookstore/server.ts`), and 15-minute atomic stock reservation (`bookStockReservations`) preventing overselling and negative stock.
  - **Admin Bookstore Management (`src/components/admin/bookstore-management.tsx`):** Dashboard metrics (real order & revenue counts, low-stock alerts, CSV exports for Orders & Inventory), Add/Edit Book form (all 22+ fields, R2 cover/sample PDF uploads, `DRAFT`/`PUBLISHED`/`COMING_SOON`/`OUT_OF_STOCK`/`ARCHIVED`), Orders + printable Packing Slip & Shipping Label + India Post manual dispatch/tracking, Offers/Coupons, and Shipping Settings (flat / weight-based / free-above / restricted PINs; inactive by default until owner approves tariffs).
  - **Itemised Receipts:** Reused `src/lib/subscriptions/receipt-pdf.ts` (`PAYMENT RECEIPT` PDF, zero invented GSTIN/tax rates) via `GET /api/payment/receipt?orderRef=...`.
- **Live Cloud Staging Verification (`web:v28`, `anjalkaran-staging-web-00028-cfm`, `scripts/verify-bookstore-staging.mjs`):**
  - **Admin RBAC & Catalogue:** Non-admin `403`; cover upload; `DRAFT` invisible publicly; `PUBLISHED` visible publicly.
  - **Checkout, Security & Concurrency:** Server quote (`59800 - 5000 = 54800` paise), tampered amount `400`, Razorpay Test Mode `BOOK_ORDER` creation, and concurrent oversell `409` PASS.
  - **Webhook, Stock & Receipts:** HMAC-signed `payment.captured` webhook (`idempotent: true` on replay, stock deducted once), `payment.failed` stock reservation release, Admin India Post dispatch update, cross-account receipt `403`, and `%PDF-` itemised `PAYMENT RECEIPT` PASS.
  - **Regression Gate:** `45-verify-topic-availability-regression.ts` **17 / 17 PASS**.
  - **Browser Screenshots Note:** Automated headless Chromium capture of the live staging pages remains blocked on this Windows host by outbound `Timeout 20000ms` to `anjalkaran-staging.web.app/auth/login` (see §16); owner visual review is ready at the staging URLs above.
- **Remaining Business Decisions Requiring Owner Approval:**
  1. Shipping tariff structure & activation (`bookstoreConfig/shipping.active` currently `false`).
  2. Book & shipping GST / tax treatment and invoice format.
  3. Book cancellation, return, and refund policy before enabling automatic book refunds.
  4. Owner approval to publish real book titles, ISBNs, prices, and stock quantities (zero real books published).

## 15. Common Printed Book Interest Registration (`/book-request`, `web:v29`, Commit `b57f3abb`)
- **Public Registration Link:** `https://anjalkaran-staging.web.app/book-request` (no student login, payment, email, or delivery address required; EN / TA / HI interface).
- **Admin Book Interest Dashboard:** `https://anjalkaran-staging.web.app/dashboard/admin?section=bookstore` → `Book Interest` tab.
- **Deduplication & Anti-Spam (`src/app/api/book-request/route.ts`):**
  - Normalizes 10-digit Indian mobile/WhatsApp numbers (`^[6-9]\d{9}$`), enforces one canonical record per unique mobile (`bookInterestRequests/{mobile}`), and merges/preserves existing `selectedBooks` (`MTS`, `POSTMAN`, `PA`) when a customer adds more books later.
  - Includes honeypot spam guard and sliding-window IP rate limiting (10 req / 5 min), with zero public exposure of registered customer data.
- **Admin Dashboard (`src/app/api/bookstore/admin/interest/route.ts`, `src/components/admin/bookstore-management.tsx`):**
  - Displays real counts: total unique interested customers, MTS requests, Postman/MG requests, PA/SA requests, total book requests, daily/weekly counts, exam filter, search, contact status (`PENDING` / `NOTIFIED` / `CONVERTED`), campaign enable/disable toggles, and CSV export.
- **Live Cloud Staging Verification (`web:v29`, `scripts/verify-book-request-staging.mjs`):** **4 / 4 PASS** (public campaign GET zero-PII, invalid mobile & honeypot 400, unique mobile normalization + selection merge, Admin RBAC 403 + metrics + CSV export + contact status update).

## 16. Course Registration & Bookstore Availability Control (`web:v30`, Commit `e1ddc9c3`)
- **Common Book Interest Registration URL:** `https://anjalkaran-staging.web.app/book-request`
- **Admin Availability Settings URL:** `https://anjalkaran-staging.web.app/dashboard/admin?section=launch-controls` (`Admin Dashboard → Settings → Launch & Availability Controls`)
- **Owner-Approved Default Status (`src/lib/launch-controls.ts`, `platformConfig/launchControls`):**
  - **Test Batch (`MTS`, `POSTMAN`, `PA`):** `OPEN` (Registration Open)
  - **Complete Course (`MTS`, `POSTMAN`, `PA`):** `COMING_SOON` (Registration Opening Soon; new purchases and Complete Course upgrades disabled server-side while preserving details, benefits, approved pricing, and existing subscribers)
  - **Printed Book Interest (`/book-request`):** `OPEN` (MTS, Postman/MG, PA/SA)
  - **Printed Book Sales (`/bookstore`):** `COMING_SOON` (physical checkout disabled server-side until owner approval)
- **Server & UI Enforcement:**
  - Enforced in `/api/payment/create-order`, `/api/payment/upgrade-quote`, `/api/bookstore/checkout`, `/api/launch-controls` (with `LAUNCH_CONTROLS_UPDATED` audit logging), and synced across Homepage (`src/app/page.tsx`), Courses & Upgrade (`src/app/dashboard/upgrade/page.tsx`), and Bookstore (`src/app/bookstore/page.tsx`).
- **Live Cloud Staging Verification (`web:v30`, `scripts/verify-launch-controls-staging.mjs`):** **4 / 4 PASS** (default status verified, Test Batch `200`, Complete Course & Upgrade `403 COMPLETE_COURSE_COMING_SOON`, Printed Book Sales `403 BOOK_SALES_COMING_SOON`, Admin RBAC `403`, live toggle + audit log + defaults restored). Also deployed `firestore.rules.v2.draft` to `anjalkaran-staging`.

## 17. Individual Book Interest Options — 9 Planned Books (`web:v31`, Commit `d3b60017`)
- **9 Planned Book Titles (`src/lib/bookstore/interest-catalog.ts`):** `Part A – Postal Knowledge`, `Part B – General Subjects`, and `Previous Year Question Papers (PYQ)` across each of `GDS to MTS`, `Postman / Mail Guard`, and `PA / SA`.
- **Per-Book Single-Selection Radio Options (`src/app/book-request/page.tsx`):** Every book inside selected examination(s) displays 4 independent radio buttons (`English`, `Tamil (தமிழ்)`, `Hindi (हिन्दी)`, `Not Interested`) with **no preselection** and required completion for every book in selected exam(s). Unselected exams remain unanswered and distinct from explicit `NOT_INTERESTED`.
- **Admin 9-Row Demand Report (`src/app/api/bookstore/admin/interest/route.ts`, `src/components/admin/bookstore-management.tsx`):** Displays `Examination | Book Type | English | Tamil | Hindi | Not Interested | Total Interested` (excluding `Not Interested` from `Total Interested`), plus `Demand Summary CSV` (`?format=demand_csv`) and `Customer Responses CSV` (`?format=csv`).
- **Live Cloud Staging Verification (`web:v31`, `scripts/verify-book-request-staging.mjs`):** **4 / 4 PASS** (unanswered book 400 rejection, independent per-book languages & `NOT_INTERESTED` vs unanswered, unique mobile merge, Admin 403 RBAC + 9-row demand matrix & CSV header verified).

## 18. Isolated Production Release Preparation — Public Book Interest Registration (`web:v32`, Commit `b2434e17`)
- **Proposed Production Registration URL:** `https://anjalkaran.in/book-request` (no student login, no staging Basic Auth, no payment).
- **Isolated Production Release Scope (Cherry-Pick / Isolated Branch from `master` `308a9ffc` — NOT full `academy-v2`):**
  1. `src/lib/bookstore/interest-catalog.ts` (9 planned books × 3 languages = 27 editions).
  2. `src/app/book-request/page.tsx` (mobile-first EN/TA/HI form, 4 single-selection radio options per book, no preselection, consent + Privacy Notice).
  3. `src/app/api/book-request/route.ts` (mobile normalization, `409 EXISTING_RESPONSE_PROTECTED` preventing unverified overwrites of existing customer responses/names, honeypot + IP rate limit).
  4. `src/app/api/bookstore/admin/interest/route.ts` (Admin-only 9-row demand matrix, `NOT_INTERESTED` & synthetic record exclusion, CSV exports, campaign toggles).
  5. Minimal Admin UI integration in `src/components/admin/admin-panel.tsx` (or `BookInterestAdmin` standalone panel) + `firestore.rules` rule for `bookInterestRequests/{mobile}` (`allow read, write: if isAdmin()`).
  - **Explicitly Excluded from Production Release:** Full Bookstore checkout (`/bookstore/checkout`), Complete Course activation, unapproved `academy-v2` features, and any Razorpay/Test Batch modifications.
- **Pre-Release Verification Results (`web:v32`, `anjalkaran-staging-web-00032-x5k`):**
  - **9-Book / 27-Edition & Security Gate (`scripts/verify-book-request-staging.mjs`):** **PASS** (unanswered 400, 9 books × 3 editions, `409 EXISTING_RESPONSE_PROTECTED` overwrite block, safe append for unanswered exam, Admin 403 RBAC, synthetic test exclusion from printing demand).
  - **Launch Controls & Test Batch Regression (`scripts/verify-launch-controls-staging.mjs`):** **4 / 4 PASS** (Test Batch `200` OPEN; Complete Course & Upgrade `403 COMING_SOON`; Printed Book Sales `403 COMING_SOON`).
- **Rollback Procedure:**
  1. Create a pre-release Git tag `prod-pre-book-request-<date>` on `master` (`308a9ffc`) and record the active Firebase Hosting / Cloud Run revision on `quizwiz-be479`.
  2. If rollback is required: run `firebase hosting:rollback` (or redeploy `prod-pre-book-request-<date>` to `quizwiz-be479`); `bookInterestRequests` documents in Firestore remain safely preserved read-only without affecting existing users, payments, or Test Batch subscriptions.
- **Status:** **STOPPED AT OWNER APPROVAL GATE.** Production (`quizwiz-be479` & `master`) remains 100% untouched.

## 19. Approved Isolated Production Release — Book Interest Registration (`https://anjalkaran.in/book-request`)
- **Verified Public Registration URL:** `https://anjalkaran.in/book-request` (no login, no payment, no Basic Auth).
- **Production Admin Management URL:** `https://anjalkaran.in/dashboard/admin` → **Book Interest** tab (`AdminPanel`).
- **Isolated Release Branch & Commit:** `release/book-request-prod` at **`41731b7e`** (branched from `master` `308a9ffc`; `master` and `academy-v2` were NOT merged).
- **Production Deployment Revisions (`quizwiz-be479`):**
  - **Firebase App Hosting (`anjalkaran-new`, `us-east4`):** `anjalkaran-new-build-2026-12-26-001` (serving `https://anjalkaran.in`).
  - **Firebase Hosting + SSR (`anjalkaran-new` / `ssranjalkarannew`, `us-central1`):** `ssranjalkarannew-00038-leq` -> updated Node.js 22 deployment.
  - **Firestore Rules:** Released `firestore.rules` restricting `bookInterestRequests/{mobile}` to `isAdmin()` only and `bookstoreConfig/{docId}` to public read / `isAdmin()` write, while preserving `request.auth != null` on all existing production collections.
- **Live Production Verification Results (`https://anjalkaran.in/book-request`):**
  - **Browser Verification (Mobile `360 × 800` & Desktop `1366 × 768`, no login, no Basic Auth):** **PASS** (`0px` horizontal overflow, `0` page errors, EN / தமிழ் / हिन्दी verified, 3 exams × 3 books = 9 books / 36 radio options, `0` preselected).
  - **Screenshots:** `docs/academy-v2/screenshots/prod_book_request_mobile.png`, `docs/academy-v2/screenshots/prod_book_request_desktop.png`.
  - **API & Security Verification:** Public `GET /api/book-request` `200`; unauthenticated Admin `/api/bookstore/admin/interest` `401`; invalid mobile & unanswered book `400`; existing `/dashboard/upgrade` `200` (Test Batch remains open; Complete Course & Printed Book Sales remain Coming Soon).
  - **Security Refinements Included:** Only `isSyntheticQa === true` records (settable only by Admin + `x-qa-synthetic: 1`) are excluded from printing demand; unverified additions to existing mobile numbers are flagged (`hasUnverifiedAddition: true`, `unverifiedAdditions[]`) without overwriting `fullName` or prior selections (`409 EXISTING_RESPONSE_PROTECTED`).
- **Rollback Reference:**
  - Pre-release Git tag on `master`: **`prod-pre-book-request-20261226`** (`308a9ffc`).
  - Previous App Hosting revision: `anjalkaran-new-build-2026-11-04-002` (`npx firebase apphosting:rollouts:create anjalkaran-new --git-commit 308a9ffcbd3c858cc77e77d8e253015ee08735c8 --project quizwiz-be479 --force`).
