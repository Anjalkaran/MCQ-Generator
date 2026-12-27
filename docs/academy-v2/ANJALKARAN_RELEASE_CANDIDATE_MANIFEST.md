# ANJALKARAN — RELEASE CANDIDATE MANIFEST (STAGE E)

**Release Candidate Branch:** `stage-e/release-candidate` (from `stage-d/commercial-integration` `d1543557`, tag `stage-e-baseline-d1543557`)  
**Current Commit:** `4a9fe186` (+ Stage E test & documentation commit)  
**Production Baseline Preserved:** `master` (`308a9ffc`, tag `prod-pre-book-request-20261226`), `release/book-request-prod` (`78371b69`), `hotfix/book-interest-mobile` (`a84de857` awaiting deploy approval).  
**Production Rulesets Preserved (`quizwiz-be479`):** Firestore `7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, Storage `d42d5055-0ac2-4644-b54e-751ce16fe9cb`.

## Included Subsystems
- **Academy 2.0 Learning & Assessments:** 4-exam blueprints (`165/176` = `93.75%`), `/api/syllabus/availability`, Reasoning V2 (`1,000` canonical), formal exam APIs (`/api/exam/*`, `/api/reasoning/*`), leaderboard (`2026.12.rank.v1`).
- **Video Classroom (Cloudflare R2):** Private R2 adapter, signed URLs (`600s` TTL), HTTP `206` Range seeking, 2-device lock (`A-EP001` strictly `DRAFT`).
- **Subscriptions & Payments:** 14 packages (`v2026.12.v1`), `UPGRADE_POLICY` (`v2026.12.upgrade.v1`, `activeInProduction: false`), Razorpay Test Mode, `PAYMENT RECEIPT` PDFs, `launchControls` (`Complete Course: COMING_SOON`, `Printed Book Sales: COMING_SOON`).
- **Commercial Modules (Stage D):** India Post shipping & COD (`india-post.ts`), Bookstore (`bookOrders`, `bookStockReservations`), Transactional WhatsApp/Email (`transactional.ts`), Configurable GST/Invoice engine (`tax-engine.ts`), Refunds & draft `/refund-policy`.
- **Technical SEO & Hardening:** `sitemap.ts`, `robots.ts`, canonical URLs, JSON-LD, `61/61` security emulator rules, zero TS/ESLint errors, strict `next build`.
