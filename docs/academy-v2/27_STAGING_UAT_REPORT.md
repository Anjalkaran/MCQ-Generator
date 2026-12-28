# 27 — Consolidated Staging UAT Report

**Branch:** `academy-v2`  
**Production Deployment Approval:** **NOT APPROVED (Staging Review Only)**

| Area | Passed | Failed | Blocked / Pending | Summary |
|---|---:|---:|---:|---|
| Unit Tests (`scripts/verify-academy-v2.ts`) | **7** | 0 | 0 | Syllabus alias search, pluralization, dynamic video mapping, MTS blueprint, plan catalog, `checkIsPro`, opaque watermark. |
| Firestore Security Rules (`scripts/test-staging-security-and-payments.ts`) | **13** | 0 | 0 | Live emulator verification of `firestore.rules.v2.draft` (cross-user isolation, anti-privilege-escalation, ledger protection, admin access). |
| Payment Sandbox & Protected Video APIs (`scripts/test-staging-apis.ts`) | **8** | 0 | 0 | SSRF guard, Draft plan block, HMAC signature check, webhook activation, webhook idempotency, expired subscriber 403 block, premium opaque watermark. |
| Production Staging Build (`npm run build`) | **53/53 routes** | 0 | 0 | Clean Next.js 15 + PWA service worker build. |
| Authenticated Mobile & Admin Browser QA (`360×800`, `1366×768`) | **15** | 0 *(3 defects found & fixed)* | Real devices & 320–768px sweep | Fixed Firestore subcollection rules (`studyPlanner`, `mcqHistory`, `syllabusMaterials`), Profile 360px badge clipping, and Level 3 button truncation. |
| External Cloud Services (Cloudflare Stream, Razorpay Test Checkout, Cloud Staging Hosting) | 0 | 0 | **3 BLOCKED** | Awaiting owner cloud project permissions, Cloudflare Stream credentials, and Razorpay Test Mode keys. |
