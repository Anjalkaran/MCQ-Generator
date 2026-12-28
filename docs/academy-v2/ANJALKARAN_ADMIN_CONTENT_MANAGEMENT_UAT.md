# ANJALKARAN — ADMIN CONTENT MANAGEMENT UAT

**Date:** 27 December 2026
**Branch:** `stage-h1/launch-prep`
**Admin URL:** `https://anjalkaran.in/dashboard/admin` (Learning Content → Video Classes)

---

## 1. Verified Administrative Capabilities

- **Course, Subject, Chapter & Lesson Management:** Admin can create/edit courses, subjects, chapters, episodes, descriptions, thumbnails, `1080p` + `360p` video files, `.srt`/`.vtt` subtitles, lesson durations, and lesson ordering.
- **Publication Safety:** `DRAFT` / `REVIEW` / `APPROVED` / `PUBLISHED` / `ARCHIVED` states are supported; `playback-token/route.ts` blocks non-admins from playing `DRAFT`/`ARCHIVED` lessons or unpublished variants, and `academyV2PublicEnabled: false` prevents public student exposure.
- **Storage & Upload Safeguards:** Live R2 Storage card displays `0.0696 GB / 10 GB free allowance (3 videos, 7 objects) — OK`; `upload-url/route.ts` enforces `2 GB` video / `20 MB` auxiliary limits; `7/9/10 GB` threshold warnings active.
- **Book Interest & CSV Exports:** `/dashboard/admin?section=book-interest` verified live (`38` customers, `143` requests, Demand Summary & Customer Responses CSVs).
