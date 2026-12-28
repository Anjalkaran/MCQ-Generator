# 24 — Authenticated Mobile Browser QA Report

**Branch:** `academy-v2`  
**Staging URL:** `http://localhost:9002` (connected to isolated `demo-anjalkaran-staging` Firebase Emulator Suite)  
**Viewports Tested:** `360×800` (Mobile, emulated) & `1366×768` (Desktop)  
**Test Accounts Verified:** MTS Pro (`mts.pro@staging.anjalkaran.local`), Expired Subscriber (`expired.sub@staging.anjalkaran.local`), Administrator (`admin@anjalkaran.com`)

---

## Actual Browser QA Results Matrix

| # | Screen / Flow | Viewport | Status | Evidence & Notes |
|---|---|---|---|---|
| 1 | Public Homepage (`/`) — Tamil (`தமிழ்`) Header | `360×800` | **PASS** | `உள்நுழைக` right edge `333px <= 345px`; zero clipping or overflow. |
| 2 | Login (`/auth/login`) -> Authenticated Redirect | `360×800` | **PASS** | Signed in as MTS Pro (`Priya MTS Pro`), redirected to `/dashboard`. |
| 3 | Personalized Dashboard (`/dashboard`) | `360×800` | **PASS** *(after fix)* | Displays `Examination: MTS`, `Membership: Pro`, 5-tab mobile bottom nav, zero horizontal overflow. Study Planner Firestore subcollection rule (`users/{uid}/studyPlanner`) fixed after initial QA caught `permission-denied`. |
| 4 | **Learn by Topic (`/dashboard/syllabus`) — Level 1** | `360×800` | **PASS** | Compact heading, `50 Questions • 60 Minutes`, search bar, collapsed Subject Cards. |
| 5 | **Learn by Topic — Alias Search (`PLI` & `BODMAS`)** | `360×800` | **PASS** | `PLI` matches Products & Services and does NOT match BODMAS; `BODMAS` opens Level 3 bottom sheet in 2 taps. |
| 6 | **Learn by Topic — Level 2 (`Basic Arithmetic`)** | `360×800` | **PASS** | Numbered rows `01. BODMAS` .. `08. Unitary Method`, clean status badges, `"All Subjects"` back navigation. |
| 7 | **Learn by Topic — Level 3 Bottom Sheet (`BODMAS`)** | `360×800` | **PASS** *(after fix)* | EN/தமிழ்/हिन्दी pills, Watch Video, Study Notes, Practice MCQs (`10 questions available`), PYQs, My Mistakes, Bookmark, Ask a Doubt. Zero promotional fluff. Shortened `"PYQs"` and `"Bookmark"` labels to eliminate minor ellipsis at 360px. |
| 8 | Video Classroom (`/dashboard/video-classes`) — Authorized Pro | `360×800` | **PASS** | Protected staging player renders with opaque watermark (`AA-E20B-B7B0`), `-10s/+10s`, speed `0.75x–2x`, Low-Data toggle, Chapters/Notes/Practice tabs. |
| 9 | Video Classroom — Expired Subscriber (`expired.sub`) | `360×800` | **PASS** | Dashboard shows `Membership: Free`; Premium class shows `"Premium Protected Class"` lock & `"View Plans & Upgrade"` CTA (`hasPlayer: false`). |
| 10 | Mistakes, Amendments, Daily 15-Min Challenge | `360×800` | **PASS** | All routes return HTTP `200` with zero horizontal overflow (`body.width = 345px`). |
| 11 | Profile 2.0 (`/dashboard/profile`) | `360×800` | **PASS** *(after fix)* | Displays Payment History (`₹99`, `pay_stg_mts_pro_001`) and Registered Devices (`dev-android-01`). Fixed `"Pro"` badge right-edge clipping at 360px. |
| 12 | Logout & Re-login Flow | `360×800` | **PASS** | Clean logout to `/` and re-login across Pro, Expired, and Admin accounts. |

## Remaining Viewports / Flows Pending External/Device QA
- Real physical Android Chrome & iOS Safari device testing (current runs are Chromium emulated).
- Multi-viewport visual sweep at `320px`, `375px`, `390px`, `412px`, `430px`, `768px`.
- Timed full mock exam reload/offline recovery flow with real network throttling.
