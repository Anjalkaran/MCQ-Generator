# ANJALKARAN — STAGE H6.0 REGRESSION TEST REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Executed Test & Build Matrix

| Check / Suite | Command | Result | Scope / Notes |
|---|---|---|---|
| R2 Client Unit Checks | `npx tsx scripts/test-r2-unit.ts` | **PASS** | Endpoint guard, SigV4 presigning, 7/9/10 GB warnings |
| Pilot Access Security | `npx tsx scripts/verify-pilot-access-security.ts` | **12 / 12 PASS** | Unauth, non-pilot Free/Pro denial, spoofed UID, expired token, H3 pilot isolation |
| Video Renewal & R2 Guards | `npx tsx scripts/verify-video-renewal-and-r2-guards.ts` | **3 / 3 PASS** | Concurrent upload max 5, aggregate storage limit, signed URL TTL & renewal window |
| Academy 2.0 Unit & Regression | `npx tsx scripts/verify-academy-v2.ts` | **9 / 9 PASS** | Syllabus search, `pluralize`, YouTube dynamic mapping, `MTS_BLUEPRINT`, `checkIsPro`, Stage 4 regressions |
| Live Unauth Playback Probe | `POST https://anjalkaran.in/api/video/playback-token` | **HTTP 401** | Verified unauthenticated denial on live production |
| TypeScript Check | `npx tsc --noEmit` | **PASS** | 0 errors |
| ESLint Check | `npm run lint` | **PASS** | 0 errors (pre-existing warnings only) |
| Production Build | `npm run build` | **PASS** | Full Next.js 15.0.7 + PWA build succeeded |
