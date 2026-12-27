# ANJALKARAN — VIDEO PLAYBACK & PERFORMANCE REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Bucket:** `anjalkaran-videos-prod` (`WEUR`, Private, `69,626,499 B` / `0.0696 GB` total)

---

## 1. Uploaded Private Pilot Assets (Checksum-Verified, Source Files Untouched)

| Lesson ID | Episode | Object Key | Resolution | Duration | Size | SHA-256 (Prefix) |
|---|---|---|---|---|---|---|
| `pilot-a-ep001` | `A-EP001` | `pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4` | `1920×1080` (1080p only; no 360p asset) | `1157.30s` (`19m 17s`) | `53,250,034 B` (`50.78 MB`) | `cb33e32bac8d...` |
| `pilot-a-ep001` | `A-EP001` | `pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.srt` (+ `.vtt` `9,968 B`) | Subtitles | — | `10,183 B` | `20ead14035b1...` |
| `pilot-b-math-ep002` | `B-MATH-EP002` | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4` | `1920×1080` | `261.47s` (`4m 21s`) | `9,948,017 B` (`9.49 MB`) | `a88450e4cd2d...` |
| `pilot-b-math-ep002` | `B-MATH-EP002` | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4` | `640×360` | `261.47s` (`4m 21s`) | `6,404,994 B` (`6.11 MB`) | `048604f514b9...` |
| `pilot-b-math-ep002` | `B-MATH-EP002` | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.srt` (+ `.vtt` `1,628 B`) | Subtitles | — | `1,675 B` | `13a16b31ed97...` |

---

## 2. Actual India → `WEUR` R2 HTTP `206` Range Performance Measurements

Measured directly from India (`scripts/upload-prod-pilot-lessons.mjs`) against `anjalkaran-videos-prod` (`WEUR`) using signed URLs and `Range` requests (`128 KB` startup chunk, `256 KB` seek chunk at `1 MB` offset):

| Asset | Quality | Startup Latency (`HTTP 206`) | Seek Latency (`HTTP 206`) | Playback Failures |
|---|---|---|---|---|
| `A-EP001` | `1080p` (`50.78 MB`) | `643 ms` | `1,302 ms` | `0` |
| `B-MATH-EP002` | `1080p` (`9.49 MB`) | `460 ms` | `544 ms` | `0` |
| `B-MATH-EP002` | `360p` (`6.11 MB`) | `470 ms` | `428 ms` | `0` |

### Key Observations (Actual India-Based Measurements)
- **1080p vs 360p (`B-MATH-EP002`):** Switching to `360p` (`Low Data ON`) reduces mobile data consumption by **35.6%** (`6.11 MB` vs `9.49 MB`) and improves seek response time by **21.3%** (`428 ms` vs `544 ms`).
- **`WEUR` Bucket Impact:** Initial startup from India is `460–643 ms` and mid-stream seek is `428–1,302 ms` over broadband. No bucket relocation is required for internal pilot, though an `APAC` bucket can be considered before large-scale public launch if rural Indian 3G/4G users experience higher buffering.
- **Note on `A-EP001`:** Only `1080p` exists (`ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4`); no separate `360p` file was generated in BRAG Studio.
