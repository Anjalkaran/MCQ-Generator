# ANJALKARAN WEBSITE — CURRENT STATE AUDIT

**Audit Date:** 2026-12-27  
**Audit Scope:** Read-only code, Git, Firebase backend, and QA evidence audit across `master`, `release/book-request-prod`, `academy-v2`, `quizwiz-be479`, and `anjalkaran-staging`.  
**Restrictions Observed:** No production deployments, no database mutations, no branch merges, no live payments, no real COD bookings.

---

## 1. Verified Baselines

| Environment / Branch | Verified Reference | Actual Status |
|---|---|---|
| Production `master` | `308a9ffc` (`fix: update Razorpay live API credentials`) | Untouched. Pre-release tag: `prod-pre-book-request-20261226`. |
| Isolated Prod Release (`release/book-request-prod`) | `78371b69` (ahead of `13f8ccbb`, `41731b7e`, `d6ce747d`) | Deployed to Firebase App Hosting `anjalkaran-new` (`quizwiz-be479`, `us-east4`, updated `2026-12-27 11:32:05`). |
| Academy 2.0 (`academy-v2` / `stage-a/stabilisation`) | `9e1e3ae7` / `stage-a/stabilisation` (tag `stage-a-baseline-9e1e3ae7`) | Stabilised: `tsc --noEmit` `0`, ESLint `0`, `npm run build` PASS, `36/36` unit tests PASS. |
| Cloud Staging (`anjalkaran-staging`) | `anjalkaran-staging-web-00032-x5k` (`web:v32`) | Cloud Run `anjalkaran-staging-web` (`asia-south1`), `https://anjalkaran-staging.web.app`, Basic Auth + `noindex` active. |

---

## 2. Book Interest Admin Visibility — Root Cause

1. **Why the Owner Could Not See the Tab:** On `master` and the initial isolated release (`d6ce747d` / `41731b7e` / `13f8ccbb`), `/dashboard/admin` renders `src/app/dashboard/admin/page.tsx` and `src/components/admin/admin-overview.tsx` — **not** `src/components/admin/admin-panel.tsx`. The initial isolated release registered `BookInterestManagement` only inside `src/components/admin/admin-panel.tsx`, leaving `/dashboard/admin` without any Book Interest navigation item or switch case.
2. **Current Hotfix State (`78371b69`):** `BookInterestManagement` was wired into `src/app/dashboard/admin/page.tsx` (`?section=book-interest` + header button) and `src/components/admin/admin-overview.tsx` (`Content Hub`), and deployed to `anjalkaran-new`. Unauthenticated `/api/bookstore/admin/interest` returns `401`.
3. **Verified Live UAT Results (2026-12-27):** Authenticated Admin browser UAT passed for navigation, `?section=book-interest`, `36` unique customers, `137` total book requests (`41` MTS, `36` Postman/MG, `60` PA/SA), all 9 books × 3 languages, filters, and CSV downloads. **Minor UI defect found:** mobile (`390×844`) horizontal overflow (`main` `507.77px`, `table` `441.77px`) and fixed "Follow Us" social strip overlap (isolated hotfix proposed, not deployed in Stage A).

---

## 3. System-Wide Module Summary

- **Public Website & Auth:** Live in production (`/`), `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/privacy`, `/support`.
- **Book Interest (`/book-request`):** Live in production (`https://anjalkaran.in/book-request`) with 9 planned books × 3 languages, `409 EXISTING_RESPONSE_PROTECTED`, honeypot + IP rate limit, and `isSyntheticQa` exclusion.
- **Academy 2.0 Learning & Assessments (`academy-v2` / staging):** 4-exam blueprints (`MTS` 25/25, `POSTMAN` 60/60, `PA` 20/20, `IP` 60/71 = 165/176 = 93.75%), cached `/api/syllabus/availability`, Reasoning V2 (1,000 canonical / 3,000 trilingual), formal exam security (`/api/exam/start`, `/api/exam/submit`, `/api/reasoning/exam-paper`, `/api/reasoning/exam-score`), mistakes/bookmarks/daily-challenge/amendments/leaderboard (`RANKING_FORMULA_VERSION: 2026.12.rank.v1`).
- **Video Classroom:** Pivoted from Cloudflare Stream to **Cloudflare R2 Standard Storage** (signed URLs, HTTP 206 Range seeking, 2-device enforcement, Admin upload/library). Staging verified; `A-EP001` remains `DRAFT`; production R2 bucket/secrets not yet provisioned.
- **Pricing, Upgrades & Receipts:** 14 approved INR packages (`v2026.12.v1`), `UPGRADE_POLICY` (`v2026.12.upgrade.v1`, `activeInProduction: false`), PDF `PAYMENT RECEIPT` (`/api/payment/receipt`), and Launch Controls (`platformConfig/launchControls`). Interactive Razorpay Test Mode checkout, GST treatment, and formal Refund Policy remain awaiting owner confirmation.
- **Bookstore, India Post & COD:** Full storefront (`/bookstore`, `/bookstore/[id]`, `/bookstore/checkout`, `/dashboard/orders`) and Admin management (`BookstoreManagement`) verified on staging with `bookStockReservations`, coupons, printable packing slip/shipping label, and manual India Post tracking. **COD checkout and automated India Post API integration are NOT implemented.**
- **Notifications & Localisation:** Static WhatsApp support link + in-app toasts only (no automated FCM/WhatsApp/SMS/email dispatch). Trilingual coverage: `12,401` EN, `5,571` TA, `5,824` HI, `4,593` complete trilingual (`10,295` pending translation tasks blocked by Gemini `HTTP 429`).
