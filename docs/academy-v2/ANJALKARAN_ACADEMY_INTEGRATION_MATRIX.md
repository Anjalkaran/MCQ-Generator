# ANJALKARAN — ACADEMY 2.0 INTEGRATION MATRIX (C3)

**Consolidated Branch:** `stage-c/academy-integration` (branched from `stage-b/b1-security-remediation` `2dbfa0f1`, tag `stage-c-baseline-2dbfa0f1`).

| Area | Source Consolidated | Resolution / Notes |
|---|---|---|
| TypeScript, ESLint & Strict Build | `stage-a/stabilisation` (`fd39c68d`) + Stage C7 hook fixes | `ignoreBuildErrors` / `ignoreDuringBuilds` removed; `tsc` `0`, ESLint `0`. |
| Unified Security Rules | `stage-b/b1-security-remediation` (`e1d88e2f`) | Deployed & verified on `quizwiz-be479` (`7a272bd7`, `d42d5055`); `41/41` emulator PASS. |
| Book Interest & Mobile Hotfix | `release/book-request-prod` (`78371b69`) + `hotfix/book-interest-mobile` (`a84de857`) | Ported `bookResponses` breakdown, `contactFilter`, `?section=book-interest`, and mobile overflow/sidebar fixes. |
| Pricing, Subscriptions & Receipts | `academy-v2` (`web:v18`–`v19`) | 14 INR packages (`v2026.12.v1`), `UPGRADE_POLICY` (`activeInProduction: false`), PDF `PAYMENT RECEIPT`. |
| Video Classroom (Cloudflare R2) | `academy-v2` (`web:v25`) | R2 signed playback, HTTP 206 seeking, 2-device lock (`A-EP001` `DRAFT`). |
| Bookstore & Launch Controls | `academy-v2` (`web:v28`–`v30`) | `launchControls` keeps Complete Course & Printed Book Sales `COMING_SOON`. |
| Technical SEO | Stage C6 (`stage-c/academy-integration`) | `src/app/sitemap.ts`, `src/app/robots.ts`, canonical URLs, JSON-LD. |
