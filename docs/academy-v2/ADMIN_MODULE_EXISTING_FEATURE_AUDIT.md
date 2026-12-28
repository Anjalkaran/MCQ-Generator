# ANJALKARAN ACADEMY 2.0 — EXISTING ADMIN MODULE FEATURE AUDIT

**Date:** 2026-12-20  
**Branch:** `academy-v2`  
**Audit Scope:** `src/app/dashboard/admin/**`, `src/components/admin/**` (20 components), and `src/app/api/**`

---

## 1. Complete Inventory of Existing Admin Sections (`src/app/dashboard/admin/page.tsx`)

| # | Section | Component | Status Before Correction | Key Audit Finding |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Overview | `admin-overview.tsx` | Working | Hub cards & navigation work; preserved unchanged. |
| 2 | User Management | `user-management.tsx` | Working | Lists users, Pro toggle, exam history link; preserved. |
| 3 | **Video Classes (Priority 1)** | `video-class-management.tsx` | **BROKEN / SIMULATED** | File picker called `handleSimulatedFileSelect()` (no real R2 upload!), defaulted to `cloudflare_stream`, no live progress %, no `HEAD` verification, no retry, no thumbnail/subtitle upload, no Part A/B selector, single shared chapters text instead of per-language EN/TA/HI chapters, no `<video>` preview, missing Subject/Language/Tier library filters, no delete confirmation dialog. |
| 4 | **Study Material (Priority 2)** | `study-material-management.tsx` | **INCOMPLETE / PUBLIC URL** | Uploaded PDFs to Firebase Storage with no progress bar and stored unrestricted public `getDownloadURL()`. Missing Part A/B, Subject/Topic/Chapter dropdowns, Language, all 10 Material Categories, Free/Pro/Premium access control, Draft/Publish/Archive lifecycle, optional linked Video Class, PDF Preview modal, Replace PDF, and Library filters. Student page did not hide `DRAFT`/`ARCHIVED` PDFs. |
| 5 | Subscriptions & Payments | `subscription-management.tsx` | Working | Displays Pro/Premium entitlements & payment ledger; preserved. |
| 6 | Topic Management | `topic-management.tsx` | Working | CRUD for categories & topics; preserved. |
| 7 | Syllabus wise test | `syllabus-management.tsx` | Working | Blueprint syllabus management; preserved. |
| 8 | Syllabus Points | `syllabus-point-management.tsx` | Working | Syllabus point MCQs/materials; preserved. |
| 9 | MCQ Bank | `topic-mcq-management.tsx` | Working | Topic MCQ upload & structured editor; preserved. |
| 10 | Question Bank | `question-bank-management.tsx` | Working | Banked questions upload/management; preserved. |
| 11 | Reasoning Bank | `reasoning-bank-management.tsx` | Working | Reasoning questions CRUD; preserved. |
| 12 | Weekly Test | `weekly-test-management.tsx` | Working | Weekly test creation & append; preserved. |
| 13 | Daily Test | `daily-test-management.tsx` | Working | Daily test creation & append; preserved. |
| 14 | Scheduled / Live Tests | `live-test-management.tsx` | Working | Scheduled test management; preserved. |
| 15 | Leaderboard | Embedded preview | Working | Live preview + full page link; preserved. |
| 16 | Download History | `download-history-management.tsx` | Working | Audit view of material downloads; preserved. |
| 17 | Analytics | `AnalyticsTab` | Working | QnA usage metrics; preserved. |
| 18 | Feedback | `feedback-management.tsx` | Working | Student feedback triage; preserved. |
| 19 | Reports | `reports-management.tsx` | Working | CSV/data reporting; preserved. |

---

## 2. Backend API & Security Audit

| Endpoint | Admin Guard | Audit Finding & Corrective Action |
| :--- | :--- | :--- |
| `POST /api/video/upload-url` | Firebase ID token + `ADMIN_EMAILS` (`401`/`403`) | Working for MP4 presigned R2 `PUT`. Extended to also support `assetType: 'video' \| 'thumbnail' \| 'subtitle'` (`image/*`, `text/vtt`, `video/mp4`) with strict path sanitization. |
| `POST /api/video/verify-object` | **MISSING** | **Created:** Admin-only R2 `HEAD` verification + short-lived Admin preview signed `GET` URL so uploaded MP4/thumbnail/subtitle is verified on R2 before saving to Firestore. |
| `POST /api/study-material/upload-url` | **MISSING** | **Created:** Admin-only presigned R2 `PUT` URL + `HEAD` verification + Admin preview signed `GET` URL for private PDF storage (`study-materials/...`). |
| `POST /api/study-material/access-url` | Auth + Subscription Entitlement | **Created:** Server-side entitlement check (`free`, `pro`, `premium`) & `PUBLISHED` guard returning a short-lived signed `GET` URL (`600s`) — eliminates unrestricted public PDF URLs. |
| `POST /api/video/playback-token` | Server entitlement + 2-device cap | Already hardened (`10/10 PASS`); also allows Admin preview of `DRAFT` lessons via `isAdmin` check. |

---

## 3. Corrective Plan Executed
1. **Do not replace or redesign the Admin Dashboard** — upgrade the existing `VideoClassManagement` and `StudyMaterialManagement` components in place.
2. Replace simulated file selection with **real Cloudflare R2 XHR `PUT` uploads** showing filename, file size, live `%` progress, server-side `HEAD` verification, retry on error, and live in-browser preview.
3. Add full **trilingual independent EN / TA / HI** video, subtitle, title/description, and per-language chapter timestamp support, plus **BRAG Studio Bulk Episode Import** preserved alongside manual upload.
4. Upgrade **Study Material Management** with all 10 required categories, Part A/B, human-readable Subject/Topic dropdowns, Language, Free/Pro/Premium access, optional related video class, PDF preview, Replace PDF, Draft/Publish/Archive/Delete lifecycle, and protected R2 signed access.
5. Deploy exclusively to `anjalkaran-staging` (`https://anjalkaran-staging.web.app`) and verify the full Admin → Student browser workflow with real MP4 and PDF uploads.
