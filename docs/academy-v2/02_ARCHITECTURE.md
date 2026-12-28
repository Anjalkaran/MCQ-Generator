# 02 — Academy 2.0 Architecture

## Overview
Anjalkaran Academy 2.0 upgrades the live Next.js 15 + Firebase + Razorpay platform in place on branch `academy-v2`, preserving 100% of existing student accounts, subscriptions, questions, exam history, study materials, and video references.

## Key Architectural Upgrades
1. **Mobile-First App Shell (`src/app/dashboard/layout.tsx`, `mobile-bottom-nav.tsx`, `app-sidebar.tsx`):**
   - 5-tab Mobile Bottom Navigation (`Home | Learn | Practice | Tests | Profile`) with auto-hide during timed quizzes, full-screen video playback, and full-screen PDF reading.
   - Clean 6-item Desktop Sidebar (`Home | Learn | Practice | Tests | Progress | Profile`).
   - Top header with `CourseSwitcher` (`MTS ▼`) and `LanguageSwitcher` (`EN | தமிழ் | हिन्दी`).
2. **3-Level Learn by Topic (`src/components/dashboard/syllabus-explorer.tsx`, `topic-hub-modal.tsx`, `src/lib/syllabus-search.ts`):**
   - Level 1: Subject Cards (grouped by Exam Part, collapsed by default) + Global Alias Search (2-tap direct open).
   - Level 2: Numbered Topic List with real progress & resource counts + scroll restoration.
   - Level 3: Topic Learning Centre bottom sheet integrating Videos, Study Notes, Practice MCQs, PYQs, Mistakes, Bookmarks, and AI Doubts.
3. **Provider-Independent Video Classroom (`src/lib/video/provider.ts`, `src/app/api/video/playback-token/route.ts`):**
   - Preserves existing YouTube classes as Free Classes.
   - Supports protected Premium Classes via Cloudflare Stream RS256 signed JWTs (with local staging mock provider until owner configures credentials), opaque masked watermarking, and configurable device/concurrency tracking.
4. **Entitlement-Based Subscriptions & Hardened Payments (`src/lib/subscriptions/plans.ts`, `/api/payment/*`):**
   - Server-derived authoritative pricing (no client-supplied amounts).
   - Idempotent verification & webhooks with immutable `payments` and `paymentEvents` ledgers.
   - Preserves `totalExamsTaken` and honors MTS/Postman/PA cross-category entitlements.
5. **New Learning Modules:**
   - `/dashboard/practice` (Practice Hub)
   - `/dashboard/tests` (Tests Hub)
   - `/dashboard/mistakes` (My Mistake Book with 1/3/7/15/30-day spaced revision)
   - `/dashboard/daily-challenge` (Daily 15-Minute Challenge in IST)
   - `/dashboard/pyq` (Previous-Year Question Centre)
   - `/dashboard/amendments` (Latest Amendment Centre — Old Rule vs New Rule)
