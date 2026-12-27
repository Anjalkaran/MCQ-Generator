# ANJALKARAN — PRODUCTION REGRESSION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Production Project:** `quizwiz-be479` (UNTOUCHED)

---

## 1. Live Production HTTP Checks (Executed During Stage G)

| Endpoint | HTTP Status | Size | Notes |
|---|---|---|---|
| `https://anjalkaran.in/` | `200` | `36,613 bytes` | Live homepage intact |
| `https://anjalkaran.in/book-request` | `200` | `18,213 bytes` | Public Book Interest form intact (`hotfix/book-interest-mobile` `36725aa3`) |
| `https://anjalkaran.in/robots.txt` | `200` | `23 bytes` | Production `robots.txt` intact |
| `https://anjalkaran.in/sitemap.xml` | `404` | — | Expected until `stage-g`/`academy-v2` SEO routes are cut over in Stage H |

---

## 2. Preserved Production & Pre-Cutover Regression Baselines

- **Production Book Interest Admin (`https://anjalkaran.in/dashboard/admin?section=book-interest`):** Verified at `36725aa3` (`38` customers, `143` requests, `8/8` viewports `320`–`1920px`, CSV exports intact).
- **Production Security Rules (`quizwiz-be479`):** Firestore `7a272bd7-6d19-477c-8d64-fc6a217f1ce8` and Storage `d42d5055-0ac2-4644-b54e-751ce16fe9cb` preserved untouched.
- **Automated Regression & Security Baselines (from Stage F `c08e6065` + Stage G R2 unit check):**
  - `scripts/test-r2-unit.ts`: **PASS**
  - `npx tsc --noEmit`: **PASS (`0`)**
  - `npm run lint`: **PASS (`0` errors)**
  - `npm run build`: **PASS (`0`)**
  - Unit & Regression Suites: **36/36 PASS** (`book-interest` `4/4`, `pricing` `8/8`, `upgrades` `3/3`, `leaderboard` `4/4`, `topic-availability` `17/17`)
  - Security Emulator Suites: **61/61 PASS** (`41/41` B1 + `20/20` E expanded)
  - Commercial Workflows (`verify-stage-d-commercial-workflows.ts`): **ALL CHECKS PASS**
  - Migration Rehearsal (`verify-stage-c-migration-rehearsal.mjs`): **9/9 SCENARIOS + IDEMPOTENCY + PROD GUARD PASS**
