# ANJALKARAN — STAGE H6.0 VIDEO INGESTION WORKFLOW

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`

---

## 1. Reusable Admin & BRAG-Compatible Ingestion Pipeline (`video-class-management.tsx`)

1. **Asset Package Requirements:**
   - `1080p` master MP4 (`providerAssetId`, max `2 GB` enforced by `/api/video/upload-url`)
   - `360p` mobile MP4 (`lowDataAssetId`)
   - Language-specific `.vtt`/`.srt` subtitles (`subtitleObjectKey`, max `20 MB`)
   - Thumbnail, lesson metadata, syllabus `topicId` mapping, `durationSeconds`, SHA-256 checksums (`/api/video/verify-object`), `status` (`DRAFT` -> `PUBLISHED`), and `isInternalPilot` flag.
2. **Teaching Methodology Compatibility:** Standard MP4 + WebVTT caption playback preserves synchronized narration, digital pen annotations, underlining, and chapter markers without transcoding loss.
3. **Approval Separation:** Technical ingestion (`DRAFT` / `isInternalPilot: true`) remains strictly separate from owner academic quality approval before public `PUBLISHED` release.
