# ANJALKARAN — H3 PUBLIC LAUNCH SCOPE

**Date:** 28 December 2026
**Scope:** **Syllabus-Based MCQ-First Public Launch**

---

## 1. Approved for Stage H3 Public Availability (Upon Final Owner Go-Live)

- Existing QuizWiz functionality.
- Existing Free and `101` Pro student services (`1,593` migrated user accounts preserved).
- Academy syllabus-based MCQs (`/dashboard/syllabus`, `/api/syllabus/availability`).
- Test Batch (`platformConfig/launchControls`: `testBatch: OPEN`).
- Book Interest Registration (`/book-request` & `/dashboard/admin?section=book-interest`, `bookInterest: OPEN`).

---

## 2. Restricted / Disabled at Stage H3 Launch

- **Classroom Pilot Videos (`A-EP001`, `B-MATH-EP002`):** Remain **restricted** (`isInternalPilot: true`) to `pilotAllowlistEmails` / `ADMIN_EMAILS` via server-side guard in `src/app/api/video/playback-token/route.ts` and `src/app/dashboard/video-classes/page.tsx` even after `academyV2PublicEnabled: true` (`12/12` security check `11_h3_internal_pilot_videos_blocked_for_ordinary_students_when_public` PASS).
- **Commercial Services Held (`INACTIVE` / `COMING_SOON`):** Complete Course sales (`COMING_SOON`), Bookstore sales (`COMING_SOON`), GST commercial invoicing, commercial refund-policy activation, CEPT / Nadhee ERP India Post shipping & COD, and automated bulk notifications.
