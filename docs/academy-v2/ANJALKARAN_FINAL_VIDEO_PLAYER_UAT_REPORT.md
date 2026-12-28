# ANJALKARAN — FINAL VIDEO PLAYER UAT REPORT

**Date:** 27 December 2026
**Deployed Revision:** `anjalkaran-new-build-2026-12-27-008` (`2026-12-27T17:45:57.078991Z`, commit `b47822c9`)
**Rollback Revision:** `anjalkaran-new-build-2026-12-27-007` (`2026-12-27T16:57:47.776594Z`, commit `160f5871`)

---

## 1. Post-Deployment Browser Verification (`Final Video Player UAT Verifier`, `1366×768`)

Tested on `https://anjalkaran.in/dashboard/video-classes?video=pilot-b-math-ep002`:
- **Resume & Completion Persistence:** Initial load resumed at `0:40 / 4:21` on `Low Data ON` (`360P` MP4) with `Completed` status already persisted.
- **Quality, Speed, Captions & Seeking:** Switched to `Auto Quality` (`1080P` MP4), set speed to `1.25x`, enabled `CC` (Tamil subtitles rendered on-screen), played (`0:09 / 4:21`), and sought via `+10s` while playing (`0:21` → `0:34`).
- **`1080p` → `360p` Quality Switch:** Switched from `Auto Quality` (`1080P`) to `Low Data ON` (`360P`); `1.25x` speed and `CC` remained active without resetting playback to `0:00` (`3:25 / 4:21` observed).
- **Interrupted Steps (Host Server Restart / Hub Window Disconnect):**
  - Paused `360p → 1080p` switch check and post-switch reload check were interrupted by a host server restart (`conversation is not open in any Hub window`) after screenshot `final_step_26.png` (`C:\Users\shanm\.gemini\antigravity\brain\38433b98-788e-448a-81e9-305f4b19cc85\browser_evidence\2d69578a-cf65-4aec-9e02-b83b4426c737\final_step_26.png`).
  - Automatic pre-expiry signed URL renewal (`45s` before `expiresAt`) is implemented via `refreshNonce` in `src/components/video/video-classroom-player.tsx` (`TSC: 0`, `BUILD: 0`), while a full 10-minute live browser idle/playback expiry wait was not run in the interrupted session.

---

## 2. ETag Multipart Upload Verification (`scripts/upload-prod-pilot-lessons.mjs`)

- Single-part `PUT` uploads in Cloudflare R2 return an `ETag` equal to the raw MD5 hex of the object.
- Multipart uploads return an `ETag` containing a `-<partCount>` suffix (not the whole-file MD5).
- Updated `ensureUploaded` to enforce `isSinglePartEtag = Boolean(existingEtag) && !existingEtag.includes('-')`, ensuring multipart objects are never falsely skipped by whole-file MD5 comparison.
