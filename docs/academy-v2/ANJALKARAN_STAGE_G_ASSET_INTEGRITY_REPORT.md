# ANJALKARAN — STAGE G ASSET INTEGRITY REPORT

**Date:** 27 December 2026
**Bucket:** `anjalkaran-videos-prod` (`WEUR`, Private, `69,626,499 B` / `0.0696 GB`)
**Verification Script:** `npx tsx scripts/verify-prod-r2-integrity.ts` (**7/7 PASS**)
**Evidence File:** `docs/academy-v2/ANJALKARAN_STAGE_G_SHA256_INTEGRITY_EVIDENCE.json`

---

## 1. Complete 7-Object SHA-256 Verification

Every uploaded object in `anjalkaran-videos-prod` was streamed back and hashed end-to-end against its local source file in `E:\BRAG-Studio\` (or in-memory WebVTT conversion), with zero source files modified:

| # | R2 Object Key | Bytes | Complete SHA-256 | Match |
|---|---|---:|---|---|
| 1 | `pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4` | `53,250,034` | `cb33e32bac8db0ea6b94323514a024f76eaae5efc7042b15093f7899035b2390` | **EXACT MATCH** |
| 2 | `pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.srt` | `10,183` | `20ead14035b1196ec3810543168f931883d0bc2fab9e01fd9013fe73e326f618` | **EXACT MATCH** |
| 3 | `pilot/a-ep001/A_EP001_V5_TAMIL_PILOT.vtt` | `9,968` | `465df8a18650c885475108c326957f4c4a3e6c947887a828422bccf0b734aacf` | **EXACT MATCH** |
| 4 | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_1080P.mp4` | `9,948,017` | `a88450e4cd2defc97acf552dc69ae131c860654a0de2c94e9f8b9d8121fb371e` | **EXACT MATCH** |
| 5 | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_DIGITAL_PEN_PILOT_TA_360P.mp4` | `6,404,994` | `048604f514b9b48c46195e8a9504de1cd2ba3141a1de4d448cefef66359c5b6f` | **EXACT MATCH** |
| 6 | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.srt` | `1,675` | `13a16b31ed97629bbd4e9d774ae1e1c285fc3ffe4eee78b37b214aecfe28b983` | **EXACT MATCH** |
| 7 | `pilot/b-math-ep002/B_MATH_EP002_STAGE_C_V2_TA.vtt` | `1,628` | `179d2c395fe53a4fc79da9303c53fa034268c7101aad22c2fc1a76d8edd6f91f` | **EXACT MATCH** |

---

## 2. Content-Integrity Duplicate Upload Prevention

Updated `scripts/upload-prod-pilot-lessons.mjs` (`ensureUploaded`) to verify **both `Content-Length` and `ETag` (MD5 content digest)** on `HEAD` before skipping an existing object (`SKIPPED_INTEGRITY_VERIFIED`), rather than relying on byte length alone.
