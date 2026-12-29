# ANJALKARAN — STAGE H6.0 STUDENT CLASSROOM UAT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Feature & Experience Audit (`video-classes/page.tsx` & `video-classroom-player.tsx`)

| Capability | Implementation Status | Notes |
|---|---|---|
| Exam-wise & Subject/Chapter navigation | Verified in code & prior staging UAT | Supports `MTS`, `POSTMAN`, `PA` + `chapters[]` markers |
| Language selection (`English`, `Tamil`, `Hindi`) | Verified in code & prior staging UAT | `variants[lang]` switching |
| Playback speed, WebVTT subtitles, fullscreen | Verified in code & prior staging UAT | Preserved across `1080p`/`360p` switching |
| Continue Watching, last watched position, completion % | Verified in code & prior staging UAT | Persisted per user & lesson |
| Locked-content & Coming Soon / Pilot-only states | Verified (`12/12 PASS` + `401` live) | Ordinary Free/Pro students blocked from `isInternalPilot` lessons |

- **Pending Before Public Launch:** Interactive normal-browser UAT for authenticated Free, Pro, and Admin accounts during Stage H5 72-hour stabilization (completes `2026-12-31T18:33:00Z`).
