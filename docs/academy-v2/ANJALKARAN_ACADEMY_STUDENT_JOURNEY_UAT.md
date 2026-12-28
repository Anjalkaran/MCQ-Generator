# ANJALKARAN — ACADEMY STUDENT JOURNEY UAT (STAGE H1)

**Date:** 27 December 2026
**Branch:** `stage-h1/launch-prep`
**Live Revision:** `anjalkaran-new-build-2026-12-27-008` (`b47822c9`)

---

## 1. Resumed Video Player Quality, State & Persistence Verification (`1366×768`)

Tested on `https://anjalkaran.in/dashboard/video-classes?video=pilot-b-math-ep002`:

1. **Playing `1080p → 360p` Switch:**
   - Started at `0:29 / 4:21` (`Auto Quality`, `1.25x` speed, `CC` Tamil subtitles active, `Playing`).
   - Switched to `Low Data ON` (`360P` MP4): `Playing` state, `1.25x` speed, and `CC` Tamil subtitles were preserved (`2:12 / 4:21` after ~90s of `1.25x` playback across automation steps).
   - **Explanation of Earlier `0:34 → 3:25` Observation:** During the earlier host server restart, the click script timed out while the video continued playing for ~2m51s, advancing the timer from `0:34` to `3:25`.
2. **Paused `360p → 1080p` Switch (Exact Position & State Check):**
   - Paused at **`2:35 / 4:21`**, switched `Low Data ON` → `Auto Quality` (`1080P` MP4).
   - Result: Remained **`PAUSED`** at exact **`2:35 / 4:21`**, preserving `1.25x` speed and `CC` Tamil subtitles.
3. **Reload & Resume Persistence:**
   - Reloaded `/dashboard/video-classes?video=pilot-b-math-ep002`: resumed at **`2:35 / 4:21`**. *(Note: speed resets to `1x` and `CC` defaults off on full page reload; `Mark Complete` / `Completed` persistence was verified separately in Stage G).*
4. **Syllabus Navigation (`/dashboard/syllabus`):**
   - Cleanly rendered Part A (`Post Office Guide Part I: 18 Videos, 36 Notes`; `Postal Manual Volume V: 1 Note`) and Part B (`General Awareness / Knowledge: 33 Notes`; `Basic Arithmetic: 1 Video, 8 Notes`).

---

## 2. Unverified / Pending Tests (Not Marked Passed)

- **10-minute live idle/playback signed-URL auto-renewal wait:** Implemented (`refreshNonce` 45s before `expiresAt`) and verified in TypeScript/build, not awaited for 10 full minutes in the live browser.
- **Full logout → login → resume cycle & live authenticated non-pilot student denial:** Unauthenticated denial (`HTTP 401` + isolated incognito UI) and unit/security matrix (`11/11`) are verified; live non-pilot Google account browser test remains pending a non-pilot test account.
