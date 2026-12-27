# ANJALKARAN — STAGE G FINAL PLAYBACK UAT REPORT

**Date:** 27 December 2026
**Deployed Revision Tested:** `anjalkaran-new-build-2026-12-27-007` (`160f5871`)
**Bucket:** `anjalkaran-videos-prod` (`WEUR`, Private, `69,626,499 B` / `0.0696 GB`)

---

## 1. HTTP Range Measurements vs Browser-Based Results (India)

### A. Direct HTTP `206` Range Benchmarks (`scripts/upload-prod-pilot-lessons.mjs`)
| Asset | Quality | Startup (`HTTP 206`) | Seek (`HTTP 206`) | Failures |
|---|---|---:|---:|---:|
| `A-EP001` | `1080p` (`50.78 MB`) | `643 ms` | `1,302 ms` | `0` |
| `B-MATH-EP002` | `1080p` (`9.49 MB`) | `460 ms` | `544 ms` | `0` |
| `B-MATH-EP002` | `360p` (`6.11 MB`) | `470 ms` | `428 ms` | `0` |

### B. Authenticated End-to-End Browser Playback (`https://anjalkaran.in`)
- **`pilot-b-math-ep002` (Desktop `1366×768`):**
  - `POST /api/video/playback-token`: `HTTP 200` (`server-timing: dur=285`).
  - `tDomReady`: `7,996 ms`; `<video>` attached: `9,377 ms` (`694×389.5` px), streaming `1080p` (`206 Partial Content`) with first frame rendered (`Basic BODMAS Problem: 5 + 3 × 2`).
  - Seek (`+10s` × 3): reached `0:30 / 4:21` (`Rough Work` frame).
  - Speed control: `1x` → `1.25x` (`0.75x`–`2x` supported).
  - Tamil Subtitles: `<track kind="subtitles" label="Tamil">` attached (`trackCount = 1`) and `CC` toggled ON.
  - `1080p` → `360p` (`Low Data ON`): switched `<video>` `src` to `B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4` (`206 Partial Content`).
  - Completion toggle: `Mark Complete` ↔ `Completed` verified.
- **`pilot-a-ep001` (Mobile `360×800`):**
  - Streamed `ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4` (`206 Partial Content`, `19:17`, 1080p only; no 360p asset exists), `<track kind="subtitles" label="Tamil" default>` attached, `+10s` seeks advanced cleanly (`0:13 → 0:26 → 0:42 → 0:54`), `0px` horizontal overflow (`345` inside `360`).

---

## 2. Player Enhancement Added Post-Test (Local Commit Pending Next Rollout)

- In `anjalkaran-new-build-2026-12-27-007`, toggling quality reloaded `<video>` from `0:00`.
- Updated `src/components/video/video-classroom-player.tsx` (`TSC: 0`) to preserve exact playback position (`resumePosRef`) and `wasPlayingRef` across quality switches and add an automatic pre-expiry signed URL renewal timer (`45s` before `expiresAt`).
