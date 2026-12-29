# ANJALKARAN — STAGE H6.1A REQUIREMENT TRACEABILITY MATRIX

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

| Req ID | Requirement | Existing / New | Source References | Automated Evidence | Browser Evidence | Status | Remaining Action |
|---|---|---|---|---|---|---|---|
| H6.1-01 | Exam & language catalogue | Existing + H6.1 | `src/app/dashboard/video-classes/page.tsx` | `tsc`, `build` PASS | Prior staging (`final_step_51.png`) | **PARTIAL PASS** | Owner browser UAT |
| H6.1-02 | Course/Subject/Chapter/Lesson hierarchy | Existing | `src/lib/types-v2.ts`, `video-classes/page.tsx` | `verify-academy-v2.ts` PASS | Prior staging | **PASS** | — |
| H6.1-03 | Student course dashboard | Existing + H6.1 | `src/app/dashboard/video-classes/page.tsx` | `tsc`, `build` PASS | `final_step_51.png` | **PARTIAL PASS** | Owner browser UAT |
| H6.1-04 | Continue Watching & cross-device resume | H6.1 + H6.1A | `/api/video/progress/route.ts`, `video-classroom-player.tsx`, `video-classes/page.tsx` | `tsc`, `build` PASS | `NOT TESTED` (cross-device live) | **IMPLEMENTED** | Owner cross-device UAT |
| H6.1-05 | Lesson completion & progress % | H6.1 + H6.1A | `/api/video/progress/route.ts`, `video-classes/page.tsx` | `tsc`, `build` PASS | `NOT TESTED` (H6.1A live) | **IMPLEMENTED** | Owner browser UAT |
| H6.1-06 | Speed & subtitle controls | Existing | `src/components/video/video-classroom-player.tsx` | `tsc`, `build` PASS | Stage H1 (`final_step_26.png`) | **PASS** | — |
| H6.1-07 | Low-bandwidth mobile playback (`360p`) | Existing | `video-classroom-player.tsx` (`lowDataMode`) | `verify-video-renewal-and-r2-guards.ts` | Stage H1 (`final_step_26.png`) | **PASS** | — |
| H6.1-08 | Lesson PDF notes, MCQs & related tests | Existing | `video-classroom-player.tsx` (`resources` tab) | `verify-academy-v2.ts` PASS | Prior staging | **PASS** | — |
| H6.1-09 | Admin course & lesson management | Existing | `src/components/admin/video-class-management.tsx` | `tsc`, `lint`, `build` PASS | `final_step_62.png` (prior) | **BLOCKED (UAT)** | Owner Admin UAT |
| H6.1-10 | Draft/preview/publish/unpublish/pilot | Existing | `video-class-management.tsx`, `playback-token/route.ts` | `verify-pilot-access-security.ts` 12/12 | `BLOCKED` | **PARTIAL PASS** | Owner Admin UAT |
| H6.1-11 | Secure video ingestion & metadata validation | Existing | `/api/video/upload-url`, `/api/video/verify-object` | `verify-video-renewal-and-r2-guards.ts` 3/3 | — | **PASS** | — |
| H6.1-12 | Entitlement enforcement (UI & server) | Existing + H6.1 fix | `entitlements.ts`, `playback-token/route.ts`, `video-classes/page.tsx` | `12/12 PASS`, live `401` | `BLOCKED` (Pro/Free live) | **PARTIAL PASS** | Owner Free/Pro UAT |
| H6.1-13 | Storage & delivery cost monitoring | Existing | `/api/video/storage-usage`, `test-r2-unit.ts` | `test-r2-unit.ts` PASS | — | **PASS** | — |
| H6.1-14 | Responsive mobile/tablet/desktop | Existing | `video-classes/page.tsx`, `video-classroom-player.tsx` | `build` PASS | `final_step_26.png` | **PASS** | — |
| H6.1-15 | EN/TA/HI classroom interface | H6.1 | `CLASSROOM_LABELS` in `video-classes/page.tsx` | `tsc`, `build` PASS | `NOT TESTED` (TA/HI live) | **IMPLEMENTED** | Owner browser UAT |
