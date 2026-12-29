# ANJALKARAN — STAGE H6.0 CLASSROOM EXISTING FEATURE AUDIT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Audited Classroom Modules (Reused Without Duplication)

| Component / Route | Purpose | Observed Status |
|---|---|---|
| `src/app/dashboard/video-classes/page.tsx` | Student classroom catalog, pilot check, search, category filter (`all`/`free`/`premium`) | Existing & functional |
| `src/components/video/video-classroom-player.tsx` | Adaptive `1080p`/`360p` HTML5 player, WebVTT subtitles, speed, fullscreen, resume, auto URL renewal | Existing & functional |
| `src/components/admin/video-class-management.tsx` | Admin upload, metadata, draft/published/archived lifecycle, R2 verification | Existing & functional |
| `src/app/api/video/playback-token/route.ts` | Server-authoritative 11-step auth, `isInternalPilot` guard, rate limiter (`20/60s`), SigV4 playback signing | Existing & hardened |
| `src/app/api/video/upload-url/route.ts` | Admin-only signed R2 upload (`2 GB` video / `20 MB` subtitle/thumb guard) | Existing & hardened |
| `src/app/api/video/verify-object/route.ts` | R2 object existence & checksum verification | Existing & functional |
| `src/app/api/video/storage-usage/route.ts` | Aggregate R2 storage monitoring (`7 / 9 / 10 GB` thresholds) | Existing & functional |
| `src/lib/cutover/pilot-gate.ts` | `isUserAllowedInAcademyV2Pilot`, `isPilotLessonAllowedForUser` | Existing & enforced |

---

## 2. Internal Pilot Assets Audited in `quizwiz-be479` (Read-Only)

1. **`pilot-a-ep001`** (`episodeId: A-EP001`) — `[Internal Pilot] A-EP001 — Postal Knowledge Tamil Classroom (V5)` | `status: PUBLISHED` | `accessTier: free` | `isInternalPilot: true` | `examCategories: ["MTS", "POSTMAN", "PA"]` | `subjectName: "Post Office Guide Part I"` | `variants: ["Tamil"]`.
2. **`pilot-b-math-ep002`** (`episodeId: B-MATH-EP002`) — `[Internal Pilot] B-MATH-EP002 — BODMAS & Simplification (Tamil Digital Pen)` | `status: PUBLISHED` | `accessTier: free` | `isInternalPilot: true` | `examCategories: ["MTS", "POSTMAN", "PA"]` | `subjectName: "Basic Arithmetic"` | `variants: ["Tamil"]`.

**Finding:** Zero duplicate classroom modules needed. Both pilot lessons remain locked to `pilotAllowlistEmails` / `ADMIN_EMAILS` (`isInternalPilot: true`).
