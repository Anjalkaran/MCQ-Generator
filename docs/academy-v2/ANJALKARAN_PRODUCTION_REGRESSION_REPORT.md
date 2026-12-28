# ANJALKARAN — PRODUCTION REGRESSION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Deployed Revision:** `anjalkaran-new-build-2026-12-27-006` (`e526382a650add0487b6158af455f4acde436caf`)

---

## 1. Post-Deployment Live Production HTTP & Browser Checks

| Check | Viewport / Auth | Result |
|---|---|---|
| `https://anjalkaran.in/` | Desktop `1366×768` & HTTP | **HTTP 200**, `44,886 bytes`, `0px` horizontal overflow |
| `https://anjalkaran.in/book-request` | Mobile `360×800` & HTTP | **HTTP 200**, `20,948 bytes`, `0px` horizontal overflow |
| `https://anjalkaran.in/robots.txt` | HTTP | **HTTP 200**, `264 bytes` |
| `https://anjalkaran.in/sitemap.xml` | HTTP | **HTTP 200**, `1,205 bytes` |
| `https://anjalkaran.in/auth/login` | Mobile `360×800` | **HTTP 200**, `0px` horizontal overflow |
| `https://anjalkaran.in/dashboard/video-classes` | Mobile `360×800` (active auth session) | **HTTP 200**, `/api/cutover/pilot-status` `200`, `0px` horizontal overflow |
| `/api/cutover/pilot-status` (unauth) | HTTP | **HTTP 401** (fail-closed) |
| `/api/video/playback-token` (unauth POST) | HTTP | **HTTP 401** (fail-closed) |

---

## 2. Preserved Pre-Deployment Verification Baselines

- `npx tsc --noEmit`: **PASS (`0`)** | `npm run lint`: **PASS (`0` errors)** | `npm run build`: **PASS (`0`)**
- Unit & Regression Suites: **36/36 PASS** (`book-interest` `4/4`, `pricing` `8/8`, `upgrades` `3/3`, `leaderboard` `4/4`, `topic-availability` `17/17`) + `test-r2-unit.ts` (**PASS**)
- Security Emulator: **41/41** B1 + **20/20** E expanded = **61/61 PASS**
- Pilot Security Matrix (`verify-pilot-access-security.ts`): **11/11 PASS**
- Production R2 Validation (`verify-prod-r2.mjs`): **9/9 PASS** (`WEUR`, `0 B` post-cleanup)
