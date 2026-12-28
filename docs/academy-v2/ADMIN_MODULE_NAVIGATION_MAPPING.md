# ANJALKARAN ACADEMY 2.0 — ADMIN MODULE NAVIGATION MAPPING

**Date:** 2026-12-20  
**Scope:** Complete mapping of every existing Admin feature into the simplified 6-category structure with 100% legacy route compatibility (`?section=...`).

---

## 1. Six Primary Categories & Feature Mapping

| Primary Category | New User-Friendly Label | Previous Name(s) | Route / Section Key | Legacy Deep Links Preserved |
| :--- | :--- | :--- | :--- | :--- |
| **Students** | Student Management | People Management → User Directory | `users` | `?section=users` |
| **Students** | Subscriptions | Subscriptions & Payments | `subscriptions` | `?section=subscriptions` |
| **Students** | Student Progress | Reports | `reports` | `?section=reports` |
| **Learning Content** | Video Classes | Content Hub → Video Lecture Bank | `video-classes` | `?section=video-classes` |
| **Learning Content** | Study Materials | Content Hub → Study Portfolios | `study-material` | `?section=study-material` |
| **Learning Content** | Syllabus & Topics | Topic Repository + Syllabus Point Management + Syllabus wise test | `syllabus-topics` (Tabbed) | `?section=topics`, `?section=syllabus-points`, `?section=syllabi` |
| **Assessments** | Question Bank | MCQ Bank + Custom Question Bank | `question-hub` (Tabbed: Topic MCQ Bank / Custom Question Bank) | `?section=topic-mcq`, `?section=question-bank` |
| **Assessments** | Test Series | Weekly Live Tests + Scheduled Tests + Syllabus wise test + Daily Practice | `test-series` (Tabbed: Weekly / Mock / Syllabus-wise / Daily) | `?section=weekly-tests`, `?section=scheduled-tests`, `?section=syllabi`, `?section=daily-tests` |
| **Assessments** | Daily Practice | Daily Test / Daily Practice | `daily-tests` | `?section=daily-tests` |
| **Assessments** | Reasoning | Reasoning Modules / Reasoning Bank | `reasoning-bank` | `?section=reasoning-bank` |
| **Reports** | Student Performance | Reports | `reports` | `?section=reports` |
| **Reports** | Leaderboards | Live Leaderboards | `leaderboard` | `?section=leaderboard` |
| **Reports** | Student Feedback | Feedback | `feedback` | `?section=feedback` |
| **Reports** | Question Reports | Review Reports / Analytics | `analytics` | `?section=analytics` |
| **Payments** | Subscription Plans | Subscriptions & Payments | `subscriptions` | `?section=subscriptions` |
| **Payments** | Payment Transactions | Subscriptions & Payments | `subscriptions` | `?section=subscriptions` |
| **Settings** | Storage Management | Download History + R2 Storage Overview | `settings-storage` | `?section=downloads` |
| **Settings** | System Settings | System Health (moved out of main overview) | `settings-system` | `?section=settings-system` |
| **Settings** | Admin Access | Authorized `ADMIN_EMAILS` | `settings-access` | `?section=settings-access` |

---

## 2. Database & Collection Preservation
- Zero database collections were merged, renamed, or deleted.
- Zero existing question IDs, user records, payment records, or historical exam attempts were modified.
