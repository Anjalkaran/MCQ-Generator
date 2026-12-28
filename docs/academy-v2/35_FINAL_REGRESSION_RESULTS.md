# 35 — Final Stage 3 Regression Test Results

**Branch:** `academy-v2`  
**Environment:** Isolated Firebase Emulator Suite (`demo-anjalkaran-staging`) + Staging Production Build (`http://localhost:9002`)

| Test Suite | Passed | Failed | Blocked | Notes |
|---|---:|---:|---:|---|
| Unit Tests (`scripts/verify-academy-v2.ts`) | **7** | 0 | 0 | Includes `BODMAS` & `PLI` alias precision regression checks. |
| Firestore & Storage Security Rules (`scripts/test-staging-security-and-payments.ts`) | **20** | 0 | 0 | Includes Stage 2 regression tests for `users/{uid}/studyPlanner/current`, `mcqHistory`, `syllabusMaterials`, and Storage Emulator ACLs (`study-materials`, `premium-materials`). |
| Staging Payment Sandbox & Video API (`scripts/test-staging-apis.ts`) | **8** | 0 | 0 | SSRF `403`, Draft plan block `400`, HMAC invalid signature `400`, webhook upgrade + ledger write, idempotent replay, free/expired/premium video token checks. |
| Staging Next.js Build (`npm run build`) | **53/53 routes + Middleware** | 0 | 0 | PWA service worker + `src/middleware.ts` staging Basic Auth & `noindex` gate compiled cleanly. |
| Automated Visual Sweep (`scripts/capture-stage3-visuals.mjs`) | **44/44 screens (`0px` overflow)** | 0 | 0 | `360×800`, `390×844`, `1366×768` + English/Tamil/Hindi + `E2E_STUDENT_JOURNEY_360x800.webm` + `31_MOBILE_SCREENSHOTS.pdf` + `ANJALKARAN_2.0_SCREENSHOTS.zip`. |
| Real Cloud Staging / Real Cloudflare Stream / Real Razorpay Test Cards | 0 | 0 | **3** | Requires owner Firebase re-auth (`firebase login --reauth`), Cloudflare Stream keys, and Razorpay `rzp_test_*` keys. |
