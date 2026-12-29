# ANJALKARAN — STAGE H6.1A ADMIN CLASSROOM WORKFLOW

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`
**Component:** `src/components/admin/video-class-management.tsx`

---

## 1. Verified Admin Capabilities

- **Creation & Editing:** Exam category (`MTS`/`POSTMAN`/`PA`), subject, `topicId`, `episodeId`, EN/TA/HI language variants, `1080p` + `360p` MP4, WebVTT subtitles, thumbnail, and chapter timestamps.
- **Lifecycle Controls:** `DRAFT` -> `PUBLISHED` -> `ARCHIVED` + `isInternalPilot` toggle (`pilot-a-ep001`, `pilot-b-math-ep002` locked to `pilotAllowlistEmails` / `ADMIN_EMAILS`).
- **Ingestion Guards:** `/api/video/upload-url` enforces Admin auth, `2 GB` video / `20 MB` subtitle caps, and `/api/video/verify-object` validates SHA-256 checksums.
- **Remaining Check:** Interactive Admin browser UAT awaiting owner login (`STAGE_H6_1A_AWAITING_OWNER_BROWSER_AUTHENTICATION`).
