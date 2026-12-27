# ANJALKARAN WEBSITE — PRODUCTION vs STAGING COMPARISON

| Dimension | Production (`quizwiz-be479`) | Isolated Release (`release/book-request-prod`) | Cloud Staging (`anjalkaran-staging`) |
|---|---|---|---|
| **Base Branch / Commit** | `master` (`308a9ffc`) | `release/book-request-prod` (`78371b69`, branched from `308a9ffc`) | `academy-v2` (`9e1e3ae7`) + `stage-a/stabilisation` (`web:v32` deployed) |
| **Hosting / Compute** | Firebase App Hosting `anjalkaran-new` (`us-east4`) | Firebase App Hosting `anjalkaran-new` (`us-east4`, updated `2026-12-27 11:32:05`) | Cloud Run `anjalkaran-staging-web` (`anjalkaran-staging-web-00032-x5k`, `asia-south1`) |
| **Public URL** | `https://anjalkaran.in` | `https://anjalkaran.in` + `/book-request` | `https://anjalkaran-staging.web.app` (Basic Auth + `noindex`) |
| **Admin Dashboard** | Legacy `src/app/dashboard/admin/page.tsx` + `AdminOverview` | Legacy Admin + `BookInterestManagement` (`?section=book-interest`, hotfix `78371b69`) | Simplified 6-category Admin + Video, Bookstore, Launch Controls, AI Audit |
| **Book Interest (`/book-request`)** | Not in `master` | Live (9 planned books, 27 editions, `409` overwrite protection) | Live (`web:v32`) |
| **Bookstore & Orders** | Not present | Not present | Implemented & verified (`COMING_SOON` via `launchControls`) |
| **Video Classroom (R2)** | Legacy YouTube-based | Legacy YouTube-based | Cloudflare R2 private bucket (`anjalkaran-videos-staging`), signed URLs, 2-device lock |
| **Pricing & Subscriptions** | Legacy ₹99 / ₹199 Pro (`isPro`, `proValidUntil`) | Legacy ₹99 / ₹199 Pro preserved | 14 INR packages (`v2026.12.v1`), `examCycles`, `UPGRADE_POLICY`, PDF receipts |
| **Question Bank & Syllabus** | Legacy Firestore collections | Legacy Firestore collections | `12,401` EN MCQs, `1,000` Reasoning V2, cached `/api/syllabus/availability` (`165/176` = 93.75%) |
| **Firestore Rules** | `request.auth != null` | `bookInterestRequests` (`isAdmin()`), `bookstoreConfig` (`read: true`), legacy `request.auth != null` | `firestore.rules.v2.draft` (owner/admin RBAC per collection) |
| **Storage Rules** | Legacy | Legacy | `storage.rules.v2.draft` |
