# Stage 5 — Admin Video Publication Verification

- **Tested Module:** `src/components/admin/video-class-management.tsx` & `src/app/dashboard/video-classes/page.tsx`
- **Verification Script:** `scripts/capture-stage5-visuals.mjs`
- **Status:** **PASS** (Staging Emulator + Simulated Upload Mode clearly labelled)

## 1. Root Cause of Stage 4 PDF Page 55 Failure
- **Observed Error:** `Failed to save lesson. Function setDoc() called with invalid data. Unsupported field value: undefined (field chapterName)`
- **Fix:** Stripped all `undefined` optional properties via `JSON.parse(JSON.stringify(newLesson))` before `setDoc()`, and ensured `video-classes/page.tsx` fetches published `lessons` whenever `user?.uid` is present (with `contextLessons` hydration fallback).

## 2. Simplified Owner Workflow & A-EP001 Pilot
- Replaced manual Subject & Syllabus Topic ID text boxes in Step 1 with human-readable **Subject** and **Syllabus Topic** dropdown selectors (`29_admin_wizard_step1_selectors.png`) that automatically resolve internal `topicId` and `topicName`.
- Added prominent **`Staging Mode — Simulated File Selection (Not Live Upload)`** notice in Step 2 (`30_admin_wizard_step2_simulated.png`).
- Configured Bulk Episode Import pilot template for **`A-EP001 — Organisation of the Department of Posts`** (`28_admin_bulk_import_a_ep001.png`) supporting 3 trilingual masterclasses, 9 Shorts, 9 thumbnails, associated PDFs, 20 model questions, official references, and strict `DRAFT` initial import.

## 3. End-to-End Publication Lifecycle Verification (Fresh Isolated Sessions)
| Step | Actor | Action & Assertion | Result |
|---|---|---|---|
| 1 | Admin (`admin@anjalkaran.com`) | Create `STG5-5514` with EN/TA/HI variants + `mat-bodmas-1` PDF + Publish | **PASS** (`31_admin_lesson_published_library.png`) |
| 2 | Eligible Premium Student (fresh login) | Navigate to Video Classroom → Premium → Search `STG5-5514` | **PASS** (`32_published_lesson_student_view.png`) |
| 3 | Free Account Student (fresh login) | Open `STG5-5514` → Verify `Premium Protected Class` lock | **PASS** |
| 4 | Expired Subscriber (fresh login) | Open `STG5-5514` → Verify `Renew to Continue` restriction | **PASS** |
| 5 | Admin (fresh login) | Edit title to `Stage 5 Edited & Republished Masterclass` → Republish | **PASS** |
| 6 | Admin → Premium Student (fresh login) | Admin clicks `Unpublish` → Student verifies `STG5-5514` disappears | **PASS** |

*Note: Real Cloudflare Stream binary upload & HLS transcoding remain **PENDING EXTERNAL CREDENTIALS** and are not claimed as live-provider verified.*
