# ANJALKARAN WEBSITE — SECURITY & INTEGRATION AUDIT

## 1. Security Findings & Blockers

1. **Firestore & Storage Rules Gap (CONFIRMED P0 PRODUCTION EXPOSURE):**
   - Inspected live `quizwiz-be479` via `firebaserules.googleapis.com`: Firestore `ruleset 8ca0a71a-9272-4c6a-962f-a3b147c683a2` protects `bookInterestRequests` and `bookstoreConfig`, but leaves all other collections open to any signed-in user (`allow read, write: if request.auth != null`). Storage `ruleset c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6` allows `read, delete: if true` on `/temp-materials/*` and `read: if true` on `/study-materials/*`.
   - Staging (`anjalkaran-staging`) is already running `firestore.rules.v2.draft` (`ruleset a249345e-3e49-4caa-b812-dc169f3d8a9b`). See `ANJALKARAN_STAGE_B_SECURITY_IMPLEMENTATION_PLAN.md` for Stage B emergency remediation.
2. **TypeScript & ESLint Build Hygiene (RESOLVED IN STAGE A):**
   - Removed `typescript.ignoreBuildErrors` and `eslint.ignoreDuringBuilds` from `next.config.js` on `stage-a/stabilisation`. `npx tsc --noEmit` (`0` errors), `npm run lint` (`0` errors, `24` pre-existing warnings), and `npm run build` all PASS.
3. **Local Service Account File:**
   - `src/lib/serviceAccountKey.json` exists locally and is gitignored (`.gitignore:40`), never committed. Production/staging must continue using Secret Manager / ADC only.
4. **Staging Access Protection:**
   - `src/middleware.ts` enforces HTTP Basic Auth + `X-Robots-Tag: noindex, nofollow, noarchive` when `NEXT_PUBLIC_APP_ENV=staging`, with targeted Bearer-authenticated API allowlists and Razorpay webhook signature verification.
5. **Admin RBAC & Customer PII:**
   - `/api/bookstore/admin/interest` enforces Firebase ID token + `ADMIN_EMAILS` / `admin === true` (`401` unauthenticated verified on production). Live authenticated Admin browser verification on `https://anjalkaran.in/dashboard/admin?section=book-interest` **PASSED** (`ANJALKARAN_BOOK_INTEREST_PRODUCTION_UAT.md`).

---

## 2. Third-Party Integration Status

| Integration | Staging Status | Production Readiness | Blocker / Remaining Action |
|---|---|---|---|
| **Firebase Auth / Firestore / App Hosting** | Active (`anjalkaran-staging`) | Active (`quizwiz-be479`, `anjalkaran-new`) | Promote `firestore.rules.v2.draft` + `storage.rules.v2.draft`; deploy required Firestore indexes. |
| **Cloudflare R2 (Video & Bookstore Assets)** | Verified (`anjalkaran-videos-staging`) | Not provisioned | Create production R2 bucket, CORS policy, API token, and Secret Manager entries. |
| **Cloudflare Stream** | Not used | Not required | Owner-approved pivot to R2 Standard Storage. |
| **Razorpay Payments & Webhooks** | API/Webhook verified in Test Mode | Live ₹99/₹199 Pro active | Interactive Test Mode browser checkout; GST/invoice & Refund Policy confirmation; Live webhook setup for new packages. |
| **Gemini AI (Translations & Audit)** | `$1.555` spent of `$10.00` cap | Not needed at runtime | `HTTP 429` quota exhaustion blocks remaining `10,295` translation tasks. |
| **India Post Shipping & COD** | Manual tracking & flat/weight config (`active: false`) | Not present | Owner tariff approval; **India Post API & COD checkout not implemented** (must be built if required). |
| **Automated Notifications (WhatsApp/FCM/Email)** | Not implemented | Not implemented | Static WhatsApp link only; requires provider selection & webhook/template setup if automated alerts are desired. |
