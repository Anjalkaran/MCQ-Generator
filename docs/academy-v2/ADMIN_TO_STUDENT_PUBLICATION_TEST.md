# ANJALKARAN ACADEMY 2.0 — ADMIN-TO-STUDENT PUBLICATION & SECURITY TEST

**Date:** 2026-12-20  
**Environment:** Private Cloud Staging (`https://anjalkaran-staging.web.app`)  
**Evidence Manifest:** `docs/academy-v2/ADMIN_MODULE_CLOUD_QA_EVIDENCE.json`  
**Status:** **11/11 PASS — CLOUD STAGING**

---

## 1. End-to-End Browser Lifecycle Verified

| # | Lifecycle Stage | Result | Detail |
| :-: | :--- | :--- | :--- |
| 1 | Admin uploads real MP4 via Admin UI to private R2 | **PASS — CLOUD STAGING** | `staging-admin-test-clip.mp4` (`254.4 KB`), `HEAD` verified |
| 2 | Admin previews uploaded video from private R2 | **PASS — CLOUD STAGING** | HTML5 `<video>` metadata loaded |
| 3 | Admin publishes staging test video (`STG-ADM-C0SE`) | **PASS — CLOUD STAGING** | Appears as `PUBLISHED` in Video Library |
| 4 | Admin uploads real PDF via Admin UI to private R2 | **PASS — CLOUD STAGING** | `staging-admin-test-notes.pdf` (`135.4 KB`), `HEAD` verified |
| 5 | Admin previews & publishes standalone PDF | **PASS — CLOUD STAGING** | Appears as `PUBLISHED` in Study Material Library |
| 6 | Premium student opens & plays newly published video on mobile (`390×844`) | **PASS — CLOUD STAGING** | Live R2 playback (`14_published_student_video_classroom.png`) |
| 7 | Student opens newly published protected PDF on mobile (`390×844`) | **PASS — CLOUD STAGING** | Protected signed URL loaded in viewer (`15_published_student_study_material.png`) |
| 8 | Admin edits video title & unpublishes back to `DRAFT` | **PASS — CLOUD STAGING** | Updated to `Staging Admin Test Video (STG-ADM-C0SE) — Edited` (`DRAFT`) (`16_edit_and_unpublish_workflows.png`) |
| 9 | Admin unpublishes test PDF back to `DRAFT` | **PASS — CLOUD STAGING** | Returned cleanly to `DRAFT` |
| 10 | Server-side RBAC check: ordinary Free student calls Admin upload/verify APIs | **PASS — CLOUD STAGING** | `POST /api/video/upload-url` = `HTTP 403`, `POST /api/video/verify-object` = `HTTP 403`, `POST /api/study-material/upload-url` = `HTTP 403` |
| 11 | Unpublished video & PDF disappear from student UI | **PASS — CLOUD STAGING** | `leakedVideo=0`, `leakedPdf=0` on student Video Classes & Study Materials |

---

## 2. Production & Content Safety Confirmation
- Real **`A-EP001`** remains strictly **`DRAFT`** (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`).
- Production (`master`, `quizwiz-be479`, live ₹99 / ₹199 Pro plans) remains completely untouched.
- Zero credentials or complete signed URLs appear in logs, reports, or screenshots.
