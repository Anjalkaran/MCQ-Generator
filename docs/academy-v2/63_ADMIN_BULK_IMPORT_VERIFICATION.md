# Stage 6 — Admin Bulk Import Verification

- **Schema:** `docs/academy-v2/61_BRAG_CONTENT_IMPORT_SCHEMA.json` (`v2.0.0`, backwards-compatible with native BRAG Studio `A_EP001_WEBSITE_MODULE.json`)
- **Validator & Normalizer:** `src/lib/content-import/episode-schema.ts`
- **Admin UI:** `src/components/admin/video-class-management.tsx`
- **Status:** **PASS**

## Verified Workflow Steps
1. **Direct Manifest Selection:** Admin uploaded the real 142KB `A_EP001_WEBSITE_MODULE.json` via file picker (`01_admin_a_ep001_validation_preview.png`).
2. **Human-Readable Selectors:** Selected Applicable Courses (`MTS`, `POSTMAN`, `PA`), Syllabus Topic dropdown (`Post Office Guide Part I — Organization of the Department`), and Content Update Type (`Initial Content Import`) without typing any Firestore IDs.
3. **Validation & Preview (`95 ms`):** Separated **0 Blocking Errors** from **Warnings** (`UNMAPPED_CHAPTER_TIMESTAMPS`, `PARTIAL_OPTION_ELIMINATION`, `OWNER_APPROVAL_PENDING`) and displayed counts (`3 MC • 9 Shorts • 9 Thumbs`, `12 PDFs • 3 Subtitles`, `60 Qs (20 Mock / 40 Practice)`).
4. **Idempotent DRAFT Import (`84 ms`):** Wrote `lessons/lesson-a-ep001` (`status: 'DRAFT'`, with `versionHistory`) and `syllabusMCQs/mcq-a-ep001` (`60` trilingual questions, `status: 'DRAFT'`) — verified in `02_admin_a_ep001_imported_as_draft.png`. Never auto-published.
5. **Repeated Import Idempotency:** Re-uploading `A_EP001_WEBSITE_MODULE.json` triggered `EXISTING_EPISODE_IDEMPOTENT_UPDATE` warning and updated the existing record cleanly without creating duplicate lessons or questions.
