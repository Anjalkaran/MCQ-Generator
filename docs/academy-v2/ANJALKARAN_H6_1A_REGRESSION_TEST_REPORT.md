# ANJALKARAN — STAGE H6.1A REGRESSION TEST REPORT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Executed Suites (`task-7246`)

| Suite / Check | Result | Notes |
|---|---|---|
| `npx tsx scripts/test-r2-unit.ts` | **PASS** | Endpoint guard, SigV4 presigning, 7/9/10 GB warnings |
| `npx tsx scripts/verify-pilot-access-security.ts` | **12 / 12 PASS** | Unauth, non-pilot Free/Pro denial, spoofed UID, expired token, H3 pilot isolation |
| `npx tsx scripts/verify-video-renewal-and-r2-guards.ts` | **3 / 3 PASS** | Concurrent upload max 5, aggregate storage limit, signed URL TTL & renewal window |
| `npx tsx scripts/verify-academy-v2.ts` | **9 / 9 PASS** | Syllabus search, `pluralize`, YouTube dynamic mapping, `MTS_BLUEPRINT`, `checkIsPro`, Stage 4 regressions |
| `npx tsc --noEmit` | **PASS** | `0` errors |
| `npm run lint` | **PASS** | `0` errors (pre-existing warnings only) |
| `npm run build` | **PASS** | Next.js 15.0.7 + PWA; `/api/video/progress` & `/dashboard/video-classes` built cleanly |
