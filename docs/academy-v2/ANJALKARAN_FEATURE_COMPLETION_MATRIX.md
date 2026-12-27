# ANJALKARAN WEBSITE — FEATURE COMPLETION MATRIX

**Status Taxonomy:** `Production verified` | `Staging verified` | `Implemented but unverified` | `Partially implemented` | `Not implemented` | `Broken` | `Blocked by external dependency` | `Awaiting owner approval`

| # | Feature / Module | Status | Evidence & Notes | Remaining Work / Blocker |
|---|---|---|---|---|
| 1 | Public website & homepage (`/`) | Production verified | Live on `anjalkaran.in`; `academy-v2` adds Launch Controls sync (`web:v30`). | Promote `academy-v2` homepage updates at cutover. |
| 2 | Authentication & student registration | Production verified | `/auth/login`, `/auth/register`, `/auth/forgot-password` live. | None for core auth. |
| 3 | Exam offerings (MTS, Postman/MG, PA/SA, IP) | Staging verified | `MTS` 25/25, `POSTMAN` 60/60, `PA` 20/20, `IP` 60/71 (`web:v22`). IP sales held `IP_COURSE_COMING_SOON`. | Fill 11 remaining IP syllabus gaps; owner approval to open IP. |
| 4 | Student dashboard (`/dashboard`) | Staging verified | `12/12` mobile/desktop QA PASS (`web:v16`); `<CompactRankSummary />` (`web:v20`). | Production cutover. |
| 5 | Learn by Topic (`/dashboard/syllabus`) | Staging verified | Lightweight `/api/syllabus/availability` (`22.9 KB`, `374 ms` warm, `web:v22`). | Production cutover. |
| 6 | Video classroom (`/dashboard/video-classes`) | Staging verified | R2 signed playback, HTTP 206 seeking, 2-device enforcement (`web:v25`). `A-EP001` in `DRAFT`. | Provision prod R2 bucket/secrets; owner approval to publish `A-EP001`. |
| 7 | Cloudflare Stream integration | Not implemented | **Owner-approved pivot to Cloudflare R2 Standard Storage** (`112_CLOUDFLARE_R2_LIVE_PILOT_ACCEPTANCE_REPORT.md`). | Confirm no Cloudflare Stream needed; keep R2 adapter. |
| 8 | Course registration (Complete Course) | Awaiting owner approval | 7 Complete Course packages implemented (`web:v18`), gated `COMING_SOON` by `launchControls`. | Owner approval to open Complete Course registration. |
| 9 | Test Batch registration | Production verified | Live in production; 7 Test Batch packages + `OPEN` launch control verified on staging (`web:v30`). | Production cutover of v2 catalog. |
| 10 | MCQs & mock examinations | Staging verified | `3,637` unique `syllabusMCQs`, `6,096` `liveTestBank`, `1,000` Reasoning V2, `8/8` formal exam security PASS (`web:v17`). | Production cutover & Firestore rules promotion. |
| 11 | Previous-year questions (PYQ) | Staging verified | `/dashboard/pyq`, `/dashboard/mock-test/previous-year`, `1,768` PYQ candidates reconciled. | Production cutover. |
| 12 | Mistake revision & bookmarks | Staging verified | `/dashboard/mistakes`, `/dashboard/bookmarks` verified in `12/12` student QA (`web:v16`). | Production cutover. |
| 13 | Daily challenges & tests | Staging verified | `/dashboard/daily-challenge`, `/dashboard/daily-test`, `/dashboard/weekly-test` verified (`web:v16`). | Production cutover. |
| 14 | Study materials & protected PDFs | Staging verified | `/dashboard/study-material`, `/dashboard/read-material/[id]`, `/api/study-material/access-url` (`web:v25`). | Production cutover & Storage rules promotion. |
| 15 | Subscription & entitlement management | Staging verified | `entitlements.ts`, `examCycles`, `upgrades.ts` (`web:v18`/`v19`), legacy Pro preserved. | Owner approval for `UPGRADE_POLICY` (`activeInProduction`). |
| 16 | Book Interest registration (`/book-request`) | Production verified | Public EN/TA/HI form live at `https://anjalkaran.in/book-request` (`release/book-request-prod` `13f8ccbb`). | Preserve during all releases. |
| 17 | Book Interest Admin tab (`/dashboard/admin?section=book-interest`) | Production verified | Hotfix `78371b69` verified post-B1: `36` customers, `137` requests, 9 books × 3 languages, CSVs, `401` unauth. Mobile overflow & "Follow Us" overlap fixed on `stage-b/b1-security-remediation`. | Deploy B3 mobile responsive hotfix upon owner approval. |
| 18 | Bookstore & inventory (`/bookstore`) | Staging verified | `web:v28` verified (coupons, 15-min `bookStockReservations`, `409` oversell guard). Gated `COMING_SOON`. | Owner approval of real book catalog, pricing, & launch. |
| 19 | Razorpay payments & receipts | Partially implemented | `OWNER_SCOPE_APPROVED`. Test Mode server order/verify/webhook/PDF verified (`web:v18`/`v19`); interactive checkout ON HOLD. | Interactive Test Mode UAT; configurable GST/invoice (accountant approval); Live Mode gated. |
| 20 | India Post shipping & COD | Partially implemented | `OWNER_SCOPE_APPROVED`. Manual India Post tracking & flat/weight shipping config (`active: false`) implemented. **COD & automated India Post API not yet implemented.** | Implement automated shipping & COD in Stage D (no real bookings). |
| 21 | Order management (`/dashboard/orders`, Admin) | Staging verified | Order history, printable packing slip/shipping label, dispatch status updates (`web:v28`). | Production cutover with Bookstore. |
| 22 | Admin dashboard (`/dashboard/admin`) | Staging verified | `academy-v2` has 6-category simplified Admin + Quick Actions (`web:v13`–`v30`); prod has legacy `AdminOverview` + hotfix `78371b69`. | Production cutover. |
| 23 | Notifications (WhatsApp / Push / Email) | Partially implemented | `OWNER_SCOPE_APPROVED`. Static `SUPPORT_WHATSAPP_URL` + in-app toasts only; transactional WhatsApp/Email not yet implemented. | Implement transactional sandbox/mock dispatch + dedup/retry/consent in Stage D. |
| 24 | English, Tamil & Hindi localisation | Partially implemented | UI localised; MCQs: `12,401` EN, `5,571` TA, `5,824` HI, `4,593` trilingual. `10,295` tasks pending. | Blocked by Gemini `HTTP 429` quota; English fallback active. |
| 25 | Mobile responsiveness | Staging verified | `0px` horizontal overflow across `360×800` mobile & `1366×768` desktop (`web:v16`). | Final production visual pass at cutover. |
| 26 | Security & privacy | Production verified | **B1 deployed (`2026-12-27T10:30:53Z`):** Firestore `7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, Storage `d42d5055-0ac2-4644-b54e-751ce16fe9cb`, `41/41` emulator PASS, `403` unauth REST verified. | Optional Data Access logging proposal awaiting owner approval. |
| 27 | SEO & performance | Implemented but unverified | `src/app/sitemap.ts`, `src/app/robots.ts`, canonical URLs, JSON-LD (`stage-c/academy-integration`), `/api/syllabus/availability` cache (`374 ms`). | Staging/production cutover + Core Web Vitals check. |
