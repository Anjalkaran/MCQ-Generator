# 45 — Stage 4 Final Regression Results

**Branch:** `academy-v2`  
**Build Under Test:** Fresh Next.js 15 Staging Production Build (`npm run build`, 53/53 routes + Middleware) against `demo-anjalkaran-staging` Firebase Emulators

| Category | Suite | Passed | Failed | Blocked | Classification |
|---|---|---:|---:|---:|---|
| **Unit Tests** | `scripts/verify-academy-v2.ts` | **9** | 0 | 0 | **PASS** (includes `BODMAS` search isolation & `normalizeLessonRecord` crash regression) |
| **Emulator Security Rules** | `scripts/test-staging-security-and-payments.ts` | **20** | 0 | 0 | **PASS** (Firestore RBAC + `studyPlanner` + `mcqHistory` + `syllabusMaterials` + Storage ACLs) |
| **Staging API & Payment Sandbox** | `scripts/test-staging-apis.ts` | **8** | 0 | 0 | **PASS** (SSRF `403`, Draft plan block, HMAC signature, webhook activation & idempotency, video playback tokens) |
| **Browser Visual QA (10-Point Gate)** | `scripts/capture-stage4-visuals.mjs` | **58** | **1** (`59_published_lesson_student_view`) | 0 | **PASS (58/59)** — 0 loading spinners, 0 error boundaries, 0 unexpected login redirects, 0px overflow |
| **E2E Video Recordings** | 4 separate `.webm` journeys | **4** | 0 | 0 | **PASS** (`STUDENT_LEARNING_JOURNEY`, `MOCK_EXAMINATION_JOURNEY`, `ADMIN_VIDEO_PUBLICATION`, `TAMIL_STUDENT_EXPERIENCE`) |
| **Real External Providers** | Cloud Staging, Cloudflare Stream, Razorpay Test Checkout | 0 | 0 | **3** | **BLOCKED** (awaiting owner auth & provider credentials) |
