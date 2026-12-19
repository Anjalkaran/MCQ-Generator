# 48 — Stage 4 Owner Visual Acceptance Checklist

**Status:** Pending Explicit Owner Review (NEVER auto-completed).

Review using [ANJALKARAN_STAGE4_VISUAL_REVIEW.pdf](./ANJALKARAN_STAGE4_VISUAL_REVIEW.pdf), [ANJALKARAN_STAGE4_SCREENSHOTS.zip](./ANJALKARAN_STAGE4_SCREENSHOTS.zip), and the 4 E2E recordings in `docs/academy-v2/stage4/`.

- [ ] **Defect A Verified Fixed (`48_admin_video_library.png`):** Admin Video Library loads cleanly with incomplete drafts labelled `Incomplete Metadata` (zero crash).
- [ ] **Defect B Verified Fixed (`15_correct_bodmas_search.png`, `16_correct_pli_search.png`):** `BODMAS` returns strictly `1 MATCHING TOPIC`; `PLI` matches `Products and Services`.
- [ ] **Defects C & D Verified Fixed (`28`–`46`):** All authenticated student routes render real content (zero loading spinners, zero unexpected login redirects).
- [ ] **BODMAS Video Link Verified (`14_topic_bottom_sheet.png`):** `BODMAS` topic bottom sheet displays `Watch Video Class — 1 class available`.
- [ ] **Trilingual UI Verified (`01`–`03`, `09`, `09b`, `10`):** English, Tamil, and Hindi interfaces render cleanly on `360px` mobile.
- [ ] **Academy Educational Thumbnails Verified (`17_video_library.png`):** Unrelated entertainment thumbnails replaced with Anjalkaran Academy branded cards.
- [ ] **Admin 5-Step Wizard & Bulk Import Verified (`49`–`54`):** All 5 steps + `B-MATH-EP002` manifest validation approved.
- [ ] **Owner Sign-Off:**
  - [ ] Approve Stage 4 Visual UX for Private Cloud Staging (`anjalkaran-staging`).
  - [ ] Confirm P0 Razorpay live secret rotation status.
  - [ ] Provide Cloudflare Stream & Razorpay Test Mode staging credentials.
