# ANJALKARAN — COMPLETE WEBSITE FEATURE AUDIT

**Date:** 27 December 2026
**Branch:** `stage-h1/launch-prep`
**Status Taxonomy:** `Implemented and verified` | `Implemented but verification pending` | `Partially implemented` | `Not implemented` | `Blocked by external dependency` | `Awaiting owner approval`

| # | Module / Feature | Classification | Observed Evidence & Genuine Gaps |
|---|---|---|---|
| 1 | Public website & homepage (`/`) | **Implemented and verified** | Live `HTTP 200`, `16/16` viewport checks (`320`–`1366px`, `0px` overflow) |
| 2 | Student registration & login (`/auth/login`, `/auth/register`) | **Implemented and verified** | Live `HTTP 200`, Google & email auth verified (`VFsotf3ZHah9hpat1tIbODFGe9b2`) |
| 3 | Book Interest public form (`/book-request`) | **Implemented and verified** | Live `HTTP 200`, `4/4` validation unit tests, `8/8` viewports `0px` overflow |
| 4 | Book Interest Admin & CSVs (`/dashboard/admin?section=book-interest`) | **Implemented and verified** | Live production verified (`38` customers, `143` requests, `401` unauth) |
| 5 | Student dashboard & navigation (`/dashboard`) | **Implemented and verified** | `12/12` staging QA + live pilot `1366×768` verified |
| 6 | Learn by Topic & syllabus (`/dashboard/syllabus`) | **Implemented and verified** | `17/17` topic availability regression PASS; `/api/syllabus/availability` (`374 ms` warm) |
| 7 | Video classroom (`/dashboard/video-classes`) | **Implemented and verified** | R2 `WEUR` (`9/9` + `7/7` SHA-256), `11/11` pilot security, `360p` + `.vtt` live (`008`) |
| 8 | Admin Video Management & R2 Storage | **Implemented and verified** | `Video Class Library (2)`, `0.0696 GB / 10 GB` live card, `2 GB`/`20 MB` upload guard |
| 9 | MCQs, mock exams & Reasoning V2 | **Implemented and verified** | `3,637` `syllabusMCQs`, `6,096` `liveTestBank`, `1,000` Reasoning V2, `41/41` emulator PASS |
| 10 | PYQs, mistakes, bookmarks & daily/weekly tests | **Implemented and verified** | Staging `12/12` student QA PASS |
| 11 | Study materials & protected PDFs | **Implemented and verified** | Storage rules + `/api/study-material/access-url` (`41/41` emulator PASS) |
| 12 | Subscriptions, upgrades & PDF receipts | **Implemented and verified** | `8/8` pricing/entitlement + `3/3` upgrade/receipt PDF tests PASS; Complete Course held `COMING_SOON` |
| 13 | Leaderboards (`/dashboard/leaderboard`) | **Implemented and verified** | `4/4` unit tests PASS (IST boundaries, anti-farming, privacy alias) |
| 14 | Trilingual MCQ translation completion | **Partially implemented** | `12,401` EN, `5,571` TA, `5,824` HI (`10,295` pending Gemini `HTTP 429` quota; English fallback active) |
| 15 | IP course syllabus & commercial launch | **Partially implemented** | `60/71` IP syllabus topics covered (`11` gaps); commercial sales held `Awaiting owner approval` |
| 16 | Complete Course public registration | **Awaiting owner approval** | `7` packages implemented; gated `COMING_SOON` via `launchControls` |
| 17 | Bookstore (`/bookstore`, `/dashboard/orders`) | **Awaiting owner approval** | `web:v28` staging-verified (`409` oversell guard); gated `COMING_SOON` |
| 18 | GST `TaxConfig` & `/refund-policy` | **Awaiting owner approval** | `tax-engine.ts` + `/refund-policy` (`200`) implemented; awaiting accountant/owner sign-off |
| 19 | India Post shipping & COD (`india-post.ts`) | **Blocked by external dependency** | Implemented & sandbox-verified; blocked on **CEPT / Nadhee ERP India Post credentials & COD contract** |
| 20 | Transactional WhatsApp & Email (`transactional.ts`) | **Blocked by external dependency** | Implemented & mock-verified; blocked on **WhatsApp Business API & SMTP credentials** |
| 21 | Security, SEO & expenditure monitoring | **Implemented and verified** | `61/61` emulator PASS, `/sitemap.xml` (`200`), `/robots.txt` (`200`), GCP `₹425` budget active |
