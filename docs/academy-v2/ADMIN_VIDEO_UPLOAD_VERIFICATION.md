# ANJALKARAN ACADEMY 2.0 — ADMIN VIDEO UPLOAD VERIFICATION

**Date:** 2026-12-20  
**Environment:** Private Cloud Staging (`https://anjalkaran-staging.web.app`, Cloud Run revision `anjalkaran-staging-web-00004-vsj`)  
**Storage Provider:** Private Cloudflare R2 (`anjalkaran-videos-staging`, APAC, Standard Storage, Public Access Disabled)  
**Status:** **PASS — CLOUD STAGING + LIVE R2**

---

## 1. Verified Independent Admin Video Upload Capabilities

- **Zero Developer Assistance:** Administrator creates a new class, selects multiple examinations (`MTS`, `Postman / Mail Guard`, `PA / SA`), Part (`Part A` / `Part B`), human-readable Subject & Topic dropdowns, Chapter, Title, and Description without entering technical Firestore IDs or using terminal commands.
- **Trilingual Independent Uploads:** Separate English, Tamil (`தமிழ்`), and Hindi (`हिन्दी`) MP4 upload cards with independent titles, `.vtt`/`.srt` subtitle upload (auto-converted to WebVTT), and per-language chapter timestamps. Drafts can be saved with one language and remaining languages added or replaced later.
- **Real Cloudflare R2 Direct Upload (Simulation Removed):**
  1. Browser requests an Admin-authenticated presigned `PUT` URL from `POST /api/video/upload-url`.
  2. Browser streams the MP4 directly to private Cloudflare R2 via XHR `PUT` with live filename, file size, and `%` progress bar + Retry button on network failure.
  3. Server runs `POST /api/video/verify-object` (`HEAD` check on R2) to confirm object existence & byte size before associating it with the Firestore lesson.
  4. Short-lived signed Admin preview URL renders inside `<video controls>` before publishing.
- **Video Library & Controls:** Search by title/subject/topic, filters for Examination, Subject, Language, Access Tier (`Free`/`Premium`), and Status (`Published`/`Draft`/`Archived`), plus `Preview`, `Edit / Replace`, `Publish`, `Unpublish`, `Archive`, and confirmation-guarded `Delete`. Preserved BRAG Studio Bulk Episode Manifest Import alongside manual upload.

---

## 2. Live Cloud Staging Upload Test Evidence (`STG-ADM-C0SE`)

- **Fixture Uploaded:** `staging-admin-test-clip.mp4` (`254.4 KB`, 4s H.264/AAC fast-start clip)
- **Live Results (`docs/academy-v2/ADMIN_MODULE_CLOUD_QA_EVIDENCE.json`):**
  - Direct R2 `PUT` + server `HEAD` verification: **PASS — CLOUD STAGING** (`Verified on R2` badge + green 100% progress bar + confirmation toast)
  - Live Admin `<video>` preview from private R2: **PASS — CLOUD STAGING** (`readyState >= 1`, `videoWidth > 0`)
  - Real `A-EP001` lesson preserved untouched as **`DRAFT`**
- **Screenshots:** `02_video_library.png`, `03_add_new_video_class.png`, `04_exam_and_topic_selection.png`, `05_trilingual_video_upload.png`, `06_actual_r2_upload_progress.png`, `07_successful_video_upload.png`, `08_video_preview.png`.
