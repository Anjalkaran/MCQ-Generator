# 15 — Test Results & Verification Report

**Branch:** `academy-v2`  
**Date:** 2026-12-19

## 1. Automated Unit Tests (`npx tsx scripts/verify-academy-v2.ts`)
- **Result:** **7 / 7 PASSED**
  1. `PASS` Syllabus search matches `BODMAS`, `POSB`, `PLI`, `RPLI`, `SB`, `RD`, Tamil (`சுருக்குக`), and Hindi (`सरलीकरण`) aliases, and enforces word boundaries on short abbreviations (`PLI` does not falsely match `simplification`).
  2. `PASS` `pluralize` renders proper singular/plural grammar (`1 Topic`, `8 Topics`, `1 Note`, `0 MCQs`).
  3. `PASS` `matchVideosForTopic` dynamically links existing YouTube classes to syllabus topics & subtopics.
  4. `PASS` `MTS_BLUEPRINT` preserves configured `50 Questions` and `60 Minutes`.
  5. `PASS` Live Pro plans preserve ₹99/₹199 pricing; Premium plans remain `isLive: false` (DRAFT).
  6. `PASS` `checkIsPro` honors MTS+Postman and PA+Postman+MTS cross-category entitlements, blocks expired subscriptions, and preserves free IP access.
  7. `PASS` Protected video provider issues opaque privacy-safe watermarks (`AA-XXXX-XXXX`, no email/phone) and staging signed playback descriptors with `allowDownload: false`.

## 2. Production Build (`npm run build`)
- **Result:** **PASSED (Exit Code 0, 53/53 routes generated)**
- PWA service worker compiled to `/sw.js`.
- All new routes (`/dashboard/practice`, `/dashboard/tests`, `/dashboard/mistakes`, `/dashboard/daily-challenge`, `/dashboard/pyq`, `/dashboard/amendments`, `/api/video/playback-token`) compiled cleanly.

## 3. Known Pre-Existing Issues (Legacy Files Outside Academy 2.0 Scope)
- `npm run typecheck` reports pre-existing TypeScript errors in legacy files (`src/ai/flows/generate-mock-test.ts`, `src/app/dashboard/search/page.tsx`, `src/components/admin/reasoning-bank-management.tsx`, `src/components/admin/video-class-management.tsx`, `src/components/mcq/create-mcq-form.tsx`). All newly authored Academy 2.0 files pass TypeScript with zero errors.

## 4. Pending Staging / Device QA
- Full authenticated end-to-end flows with synthetic staging accounts (Free, Pro, Premium, Expired, Admin) in an isolated Firebase staging project.
- Real Android Chrome & iOS Safari device testing + Lighthouse mobile audit on staging URL.
- Razorpay sandbox checkout & webhook replay verification.
