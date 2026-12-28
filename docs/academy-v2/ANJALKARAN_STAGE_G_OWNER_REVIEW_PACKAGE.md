# ANJALKARAN — STAGE G OWNER REVIEW PACKAGE & CLASSROOM INTEGRATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Live Pilot Revision:** `anjalkaran-new-build-2026-12-27-006` (`e526382a650add0487b6158af455f4acde436caf`)
**Status:** **READY FOR OWNER REVIEW & CLASSROOM ASSET APPROVAL (STOPPED AT STAGE G FINAL OWNER ACCEPTANCE GATE)**

---

## 1. Exact Production Review URLs

- **Login:** https://anjalkaran.in/auth/login (sign in with `shanmugasundaram.tsm@gmail.com`)
- **Academy Video Classroom (Pilot Only):** https://anjalkaran.in/dashboard/video-classes
  - **A-EP001 Direct Pilot URL:** https://anjalkaran.in/dashboard/video-classes?video=pilot-a-ep001
  - **B-MATH-EP002 Direct Pilot URL:** https://anjalkaran.in/dashboard/video-classes?video=pilot-b-math-ep002
- **Admin Video Management & R2 Storage Monitor:** https://anjalkaran.in/dashboard/admin (Learning Content → Video Classes)
- **Book Interest Public Form:** https://anjalkaran.in/book-request
- **Book Interest Admin & CSV Exports:** https://anjalkaran.in/dashboard/admin?section=book-interest

---

## 2. BRAG Studio Classroom Assets Located (`E:\BRAG-Studio\`, Read-Only)

| Episode | Latest Files Located | Size | Timestamp | Approval Status |
|---|---|---|---|---|
| **A-EP001** (Postal Knowledge Tamil) | `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\A-EP001-CONCEPT-MASTERY-V5\ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4` & `A_EP001_V5_TAMIL_PILOT.srt` | `53,250,034 B` (~`50.78 MB`), SRT `10,183 B` | `2026-12-27 16:20` | **UNAPPROVED PILOT** (not uploaded to `anjalkaran-videos-prod` pending owner approval) |
| **B-MATH-EP002** (BODMAS Tamil Digital Pen) | `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\B-MATH-EP002-BODMAS-SIMPLIFICATION\stage_c_v2_digital_pen\B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4`, `..._360P.mp4`, & `..._TA.srt` | 1080p `9,948,017 B` (~`9.49 MB`), 360p `6,404,994 B` (~`6.11 MB`), SRT `1,675 B` | `2026-12-27 19:35–19:36` | **UNAPPROVED PILOT** (not uploaded to `anjalkaran-videos-prod` pending owner approval) |

---

## 3. Isolated Browser & 8-Viewport Verification (`verify-stage-g-isolated-browser.mjs`)

Executed in a fresh incognito Playwright context (without logging out the owner's active session):
- **Unauthenticated `/dashboard/video-classes`:** **PASS** — restricted notice displayed, zero lessons or `X-Amz-Signature=` URLs leaked (`docs/academy-v2/screenshots/stage_g_unauth_video_classes_denied.png`).
- **All 8 Approved Viewports (`320×640`, `360×800`, `375×812`, `390×844`, `412×915`, `768×1024`, `1024×768`, `1366×768`):** **16/16 PASS** (`0px` horizontal overflow across `/` and `/book-request`).
- **Screenshots:** `stage_g_home_desktop_1366.png`, `stage_g_book_request_mobile_360.png`, `stage_g_unauth_video_classes_denied.png`.

---

## 4. Production Storage, Expenditure & Restrictions

- **`anjalkaran-videos-prod` (`WEUR`):** `0 B` (`9/9 PASS`), `r2ProdBucketReady: true`.
- **GCP Budget (`eb08d2dd-94ce-4cc2-9004-bf9a6e769c0f`):** `425 INR/month` (`~$5.00 USD`) active on `quizwiz-be479`.
- **Live Restrictions:** `academyV2PublicEnabled: false`, `pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com']`, all commercial services **INACTIVE**.
- **Pending Owner Action:** Confirm whether to upload `A-EP001-CONCEPT-MASTERY-V5` and/or `B-MATH-EP002` (`stage_c_v2_digital_pen`) as private pilot lessons in `anjalkaran-videos-prod` (keeping `DRAFT`/pilot-only), and complete your personal UAT on `https://anjalkaran.in/dashboard/video-classes` before granting **Stage G Final Owner Acceptance**.
