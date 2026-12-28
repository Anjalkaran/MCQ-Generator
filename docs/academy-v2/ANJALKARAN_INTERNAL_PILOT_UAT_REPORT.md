# ANJALKARAN — OWNER INTERNAL PILOT UAT GUIDE & CHECKLIST

**Date:** 27 December 2026
**Production Revision:** `anjalkaran-new-build-2026-12-27-006` (`e526382a650add0487b6158af455f4acde436caf`)
**Approved Pilot Account:** `shanmugasundaram.tsm@gmail.com` (`uid: VFsotf3ZHah9hpat1tIbODFGe9b2`)

---

## 1. Production Pilot Access URL & Login Instructions

1. Open **https://anjalkaran.in/auth/login** on desktop or Android mobile.
2. Sign in with **`shanmugasundaram.tsm@gmail.com`** (Google Sign-In).
3. Navigate to **https://anjalkaran.in/dashboard/video-classes** (or **Dashboard → Learn / Video Classroom**).
4. Note: Any other ordinary student account remains blocked (`HTTP 403 PILOT_ACCESS_REQUIRED`) because `academyV2PublicEnabled` is `false`.

---

## 2. Step-by-Step Owner UAT Checklist

1. **Login & Dashboard:** Confirm `shanmugasundaram.tsm@gmail.com` lands on `/dashboard`.
2. **Existing Functionality:** Confirm existing quizzes, mock tests, leaderboards, and `/book-request` + `/dashboard/admin?section=book-interest` work normally.
3. **Academy 2.0 Video Classroom:** Open `/dashboard/video-classes` and verify pilot access succeeds.
4. **Trilingual & Player Controls:** Test language switching (`EN`/`TA`/`HI`), `1080p`/`360p` (where available), subtitle sync, seeking, playback speed, fullscreen, resume position, and lesson completion.
5. **14-Step Student Journey:** Login → Dashboard → Exam → Course → Language → Subject → Chapter → Video Classroom → Lesson Completion → Chapter MCQs → Mock Exam → Results & Explanations → Progress Tracking → Resume Learning.
6. **Non-Pilot Denial:** Sign in with a non-pilot student account (or incognito) and confirm `/dashboard/video-classes` shows the Internal Pilot restriction and `/api/cutover/pilot-status` returns `401`/`403`.

---

## 3. Known Limitations & Restrictions

- `anjalkaran-videos-prod` currently has `0 B` of published classroom videos; owner-approved classroom videos or private test videos must be uploaded via Admin → Video Classes before live video streaming UAT.
- `academyV2PublicEnabled` remains `false`, and all commercial services (Complete Course, Bookstore, GST, Shipping, COD, Bulk Notifications) remain **INACTIVE**.
