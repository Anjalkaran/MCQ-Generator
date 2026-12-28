# ANJALKARAN ACADEMY 2.0 — CURRENT SYSTEM AUDIT

**Date:** 2026-12-19  
**Branch:** `academy-v2` (branched from `master` @ `308a9ffc`)  
**Repository Root:** `c:\Users\shanm\Downloads\Anjalkaran`  
**Live Domain:** `https://anjalkaran.in`  
**Hosting:** Firebase App Hosting (`apphosting.yaml`) + Firebase Hosting (`firebase.json`, site `anjalkaran-new`) + Android TWA (`twa-manifest.json`)

---

## 1. Existing Architecture & Technology Stack

| Layer | Technology | Version / Details |
|-------|-----------|-------------------|
| **Frontend Framework** | Next.js (App Router) + React | Next.js `15.0.7`, React `18.3.1`, TypeScript `5` |
| **Styling & UI** | Tailwind CSS + shadcn/ui (Radix UI) + Framer Motion | Tailwind `3.4.1`, Radix UI primitives, `lucide-react` |
| **PWA** | `@ducanh2912/next-pwa` | `10.2.7` (disabled in dev, `NetworkFirst` pages, `CacheFirst` images) |
| **Backend / API** | Next.js Route Handlers (`src/app/api/*`) + Server Actions (`src/app/actions/*`) | Node.js 20 runtime |
| **Authentication** | Firebase Auth | Email/Password + Google Sign-In (`/__/auth/*` rewrite) |
| **Database** | Cloud Firestore | Collections: `users`, `categories`, `topics`, `videoClasses`, `studyMaterials`, `syllabusMCQs`, `syllabi`, `weeklyTests`, `dailyTests`, `liveTests`, `questionBank`, `reasoningBank`, `examHistory`, `bookmarks`, `mcqReports`, `notifications`, `feedback`, `userPlanners`, `qnaUsage`, `materialDownloads`, `aptiSolveLaunches` |
| **Storage** | Firebase Cloud Storage | `/study-materials/*`, `/temp-materials/{uid}/*` |
| **AI / Genkit** | Firebase Genkit (`1.13.0`) | `@genkit-ai/googleai`, `@genkit-ai/anthropic` (10 flows in `src/ai/flows/*`) |
| **Payments** | Razorpay (`razorpay` `2.9.4`) | Client Checkout JS + `/api/payment/{create-order,verify,webhook}` |
| **Video Streaming** | Public YouTube embeds | `youtubeVideoId` stored in `videoClasses` collection; rendered via `youtube.com/embed` |
| **Charts & PDF** | Recharts `2.15.1`, `react-pdf` `9.1.0`, `pdfjs-dist` `4.5.136`, `jspdf` `4.2.1` | Client-side PDF proxy `/api/pdf-proxy` |
| **Testing** | None configured | No Vitest, Jest, or Playwright in `package.json` |

---

## 2. Existing Modules & Routes

### Public Routes
- `/` — Landing page (Hero, Feature Cards, Government Disclaimer, floating `SocialLinksSidebar`)
- `/auth/login`, `/auth/register`, `/auth/forgot-password` — Firebase Auth flows
- `/privacy`, `/support` — Legal & support pages

### Student Dashboard Routes (`/dashboard/*`)
- `/dashboard` — Course selection grid (forces returning users to re-click their course every time)
- `/dashboard/courses/[id]` — Course hub (banners, "30-180 Days" study journey banner, Quick Access Hub)
- `/dashboard/syllabus` — "Syllabus wise test" (giant red banner + all parts/sections/topics expanded)
- `/dashboard/video-classes` — YouTube iframe grid
- `/dashboard/study-material` & `/dashboard/read-material/[id]` — Material list & PDF/HTML viewer
- `/dashboard/study-planner` — 3 fixed plans per exam (MTS: 20/30/45 days; Postman: 30/45/60; PA: 45/75/90; IP: 60/120/180)
- `/dashboard/topic-wise-mcq` & `/dashboard/topic-wise-mcq/[topicId]` — Topic MCQ practice
- `/dashboard/daily-test`, `/dashboard/weekly-test`, `/dashboard/mock-test`, `/dashboard/mock-test/previous-year`, `/dashboard/live-mock-test`, `/dashboard/online-test`, `/dashboard/general-awareness-test`, `/dashboard/reasoning-test`, `/dashboard/aptitude-simulator`
- `/dashboard/history`, `/dashboard/performance`, `/dashboard/leaderboard`, `/dashboard/bookmarks`, `/dashboard/q-and-a`, `/dashboard/search`, `/dashboard/feedback`, `/dashboard/profile`, `/dashboard/upgrade`
- `/quiz/[topicId]` & `/quiz/[topicId]/results` — Quiz engine & results

### Admin Routes (`/dashboard/admin/*`)
- `/dashboard/admin` — Tabbed admin panel (Overview, Users, Syllabus, Topics, Study Materials, Question Bank, Topic MCQs, Daily/Weekly/Live Tests, Reasoning Bank, Video Classes, Reports, Feedback, Download History)
- `/dashboard/admin/history/[userId]`, `/dashboard/admin/reports`, `/dashboard/admin/syllabus-point-management`

---

## 3. Existing Business Rules & Course Access

- **Admin Authorization:** Hardcoded email allowlist `ADMIN_EMAILS` in `src/lib/constants.ts`.
- **Course Grouping:**
  - General Group: `MTS`, `POSTMAN`, `PA`
  - Professional/Elite Group: `IP`, `GROUP B` (`IP` is currently free for everyone per `checkIsPro`; `GROUP B` is free for users whose `examCategory === 'GROUP B'`).
- **Subscription Pricing (Current Live):**
  - MTS Monthly Pro: ₹99 / month (`mts_monthly`)
  - Postman Monthly Pro: ₹99 / month (`postman_monthly`)
  - PA / SA Monthly Pro: ₹199 / month (`pa_monthly`)
  - IP / Group B: Currently free ("Elite Access Enabled").
- **Existing Entitlement Bug Found:**
  - `upgrade/page.tsx` advertises *"Access to both MTS & Postman Exams & Quizzes"* for MTS/Postman Pro and *"Access to PA/SA, Postman & MTS"* for PA Pro.
  - However, `checkIsPro(userData, targetCategory)` in `src/lib/utils.ts` enforces strict equality (`subCat !== targetUpper`), blocking MTS Pro users from Postman and PA Pro users from MTS/Postman!
- **Subscription Validity:** Calendar month (`setMonth(getMonth() + 1)`), stored as `proValidUntil` on `users/{uid}`.

---

## 4. Critical Security Findings (Immediate Action Required)

| Severity | Finding | Location | Remediation |
|----------|---------|----------|-------------|
| **CRITICAL (P0)** | Live Razorpay secret & webhook secret hardcoded as fallback strings in client-imported `constants.ts` | `src/lib/constants.ts` | **Owner must rotate Razorpay keys immediately.** Remove fallbacks; move secrets to server-only env module. |
| **CRITICAL (P0)** | Wide-open Firestore rules: `allow read, write: if request.auth != null;` | `firestore.rules` | Any authenticated student can read/modify any user's subscription, payments, or admin data. Draft strict RBAC rules (deploy only after owner approval & testing). |
| **CRITICAL (P0)** | Wide-open Storage rules: `temp-materials` allows unauthenticated `read, delete`; `study-materials` allows public `read` and any-user `write` | `storage.rules` | Restrict writes to admins; protect premium PDFs behind signed URLs / backend verification. |
| **HIGH (P1)** | SSRF in `/api/pdf-proxy` | `src/app/api/pdf-proxy/route.ts` | Fetches arbitrary URLs without allowlist or auth. Restrict to Firebase Storage domain + verify auth. |
| **HIGH (P1)** | Client-controlled payment amount in `/api/payment/create-order` | `src/app/api/payment/create-order/route.ts` | Server must derive amount from authoritative plan catalog, never trust client `amount`. |
| **HIGH (P1)** | No payment idempotency or payment ledger | `src/app/api/payment/{verify,webhook}/route.ts` | Duplicate webhook/verify calls overwrite `proValidUntil` and reset `totalExamsTaken: 0`. Add `payments` + `paymentEvents` collections with idempotent `paymentId` keys and preserve `totalExamsTaken`. |
| **MEDIUM (P2)** | Live test question paper JSON committed in `public/` | `public/live-test-question-paper-1.json` | Publicly accessible exam answers; move out of `public/`. |
| **MEDIUM (P2)** | Build checks disabled (`ignoreBuildErrors: true`, `ignoreDuringBuilds: true`) | `next.config.js` | Re-enable strict typecheck & lint in CI/staging. |

---

## 5. UI/UX & Mobile Usability Findings (Verified Against Code)

1. **Navigation Overload:** 17+ sidebar links across 5 groups (`app-sidebar.tsx`), no mobile bottom navigation bar.
2. **Repeated Course Selection:** `/dashboard` forces returning students to click their course card every visit instead of opening their personalized dashboard.
3. **Syllabus Page Overload (`syllabus-explorer.tsx`):** Giant red gradient hero banner + all Parts, Sections, and Topics expanded simultaneously; repeated micro-badges (`1 TESTS`, `1 STUDY`), decorative pulsing dots, and `"Click to Explore"` even on empty topics.
4. **Topic Modal Bloat (`topic-hub-modal.tsx`):** Decorative banner, promotional copy (`Powered by Anjalkaran`, `2026 Exam Edition`, `Select your learning path for this topic`, `professional visual guides`), and hardcoded static `"Video Classes Coming Soon"` card.
5. **Accessibility Violations:** `layout.tsx` sets `maximumScale: 1, userScalable: false` (blocks pinch-zoom); `dashboard/layout.tsx` disables `userSelect` globally and intercepts keyboard shortcuts; missing `Noto Sans Tamil` and `Noto Sans Devanagari` fonts.
6. **Floating Distractions:** `<SocialLinksSidebar />` floats over learning screens.
7. **Planner Duration Mismatch:** `courses/[id]/page.tsx` advertises `30-180 Days` while `planner-generator.ts` offers `20, 30, 45` days for MTS.
8. **Mandatory Employee ID Wall:** `dashboard/layout.tsx` blocks all students with a modal demanding an 8-digit `employeeId` and `phone` before they can use the dashboard.
9. **Brand Color Drift:** `--primary` is `0 100% 37%` (`#BD0000`) instead of official `#D62927`; logo uses `/header-logo.png` (and `/logo.png`, `/images/logo.png`, `/bird-icon.png` exist in `public/`).
10. **Performance Bottleneck:** `DashboardContext` loads ALL categories, topics, videos, studyMaterials, syllabusMCQs, weeklyTests, dailyTests, and syllabi on initial dashboard mount.

---

## 6. Data Migration & Preservation Strategy

- **Zero Destructive Changes:** All existing Firestore collections (`users`, `examHistory`, `studyMaterials`, `syllabusMCQs`, `videoClasses`, `syllabi`, `bookmarks`, `userPlanners`, `mcqReports`, `feedback`) are preserved intact.
- **Additive Schema Extensions:** New Academy 2.0 collections (`lessons`, `videoProgress`, `mistakeHistory`, `payments`, `paymentEvents`, `subscriptionPlans`, `amendments`, `pyqPapers`, `auditLogs`, `userDevices`, `dailyChallenges`) are purely additive.
- **Backward Compatibility:** All existing URLs (`/dashboard/syllabus`, `/dashboard/video-classes`, `/dashboard/courses/[id]`, etc.) continue to work seamlessly.

---

## 7. Proposed Implementation Strategy (Phases 1–11)

1. **Phase 1:** Mobile-First Design System (`#D62927`, `#0F172A`, `#F8FAFC`, `#E8B529`, `#FCE8E9`, `#15803D`), Inter + Noto Sans Tamil + Noto Sans Devanagari fonts, 5-tab Mobile Bottom Nav, clean 6-item Desktop Sidebar, accessible zoom/focus, remove floating social links.
2. **Phase 2 (Reference Module):** Complete 3-Level **Learn by Topic** (`/dashboard/syllabus`) redesign with global alias-aware search (2-tap access to BODMAS/PLI/POSB/SB/RD), Subject Cards (Level 1), Topic List (Level 2), and Topic Learning Centre Bottom Sheet (Level 3) with dynamic video/notes/MCQ availability.
3. **Phase 3:** Personalized Student Dashboard (`/dashboard`) — remembers selected exam, Change Course dropdown, clear Exam vs Membership status, Continue Learning, Today's Study Plan, Daily 15-Min Challenge, Quick Actions.
4. **Phase 4:** Integrated Video Classroom (`/dashboard/video-classes`) — Free (YouTube) + Protected Premium streaming architecture (provider-independent interface with Cloudflare Stream adapter + staging mock), 16:9 responsive player, speed/seek/resume/captions/chapters/notes/bookmarks/language switch, dynamic masked watermark, device/concurrency policy.
5. **Phase 5:** Entitlement-Based Subscriptions & Hardened Razorpay Payments — server-derived pricing, idempotent webhooks, payment history ledger, Pro/Premium draft plans (configurable, live pricing untouched until approved), fix MTS/Postman/PA entitlement bug.
6. **Phase 6:** Enhanced MCQ Practice, Automatic My Mistake Book (spaced revision 1/3/7/15/30d), Exam Recovery & Server-authoritative timer, Mobile-first Results & Performance.
7. **Phase 7:** Upgraded Study Planner (15/20/30/45/60/90/custom days + daily time + Asia/Kolkata), Daily 15-Min Challenge, Previous-Year Question Centre, Latest Amendment Centre ("Old Rule vs New Rule").
8. **Phase 8:** Admin Panel 2.0 (Video Management with workflow states, Bulk Episode Manifest Import, Amendment Centre, Subscription & Payment Reporting, Academic Review).
9. **Phase 9:** Multilingual AI Doubt Clarification (English / spoken Tamil / spoken Hindi) + PWA Safe Caching & Low-Data Mode.
10. **Phase 10–11:** Automated tests, mobile viewport verification (360/390/412/768/1366px), security review, and complete `docs/academy-v2/` release package.

---

## 8. Owner Decisions & External Configuration Required

1. **Rotate Razorpay Live Keys** (`RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`) due to prior Git exposure in `src/lib/constants.ts`.
2. **Approve Video Streaming Provider** (Cloudflare Stream recommended — see `docs/academy-v2/07_VIDEO_PROVIDER_COMPARISON.md`) and supply staging credentials when ready.
3. **Approve Draft Premium Pricing** (₹199/30d, ₹499/90d, ₹899/180d, ₹1,499/365d) before activating on live checkout.
4. **Approve Firestore & Storage Security Rules Deployment** after staging verification.
5. **Confirm Employee ID Collection Policy:** Move Employee ID from mandatory login wall to optional profile field (recommended per Section 10).
6. **Approve Production Cutover** after staging UAT and backup restore rehearsal.
