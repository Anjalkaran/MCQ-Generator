# 01 — Current System Audit

See also the root summary at [ANJALKARAN_2.0_CURRENT_SYSTEM_AUDIT.md](../../ANJALKARAN_2.0_CURRENT_SYSTEM_AUDIT.md).

This document records the baseline state of Anjalkaran Academy (`master` @ `308a9ffc`) before Academy 2.0 changes on branch `academy-v2`.

## Verified Technology Stack
- **Framework:** Next.js `15.0.7` (App Router), React `18.3.1`, TypeScript `5`
- **Styling:** Tailwind CSS `3.4.1`, Radix UI / shadcn, Framer Motion `12.38.0`
- **Auth & DB:** Firebase `11.9.1`, `firebase-admin` `12.2.0` (Cloud Firestore + Firebase Auth + Firebase Storage)
- **Payments:** Razorpay `2.9.4`
- **AI:** Firebase Genkit `1.13.0` (Google AI + Anthropic plugins)
- **PWA:** `@ducanh2912/next-pwa` `10.2.7`
- **Android Wrapper:** TWA (`twa-manifest.json`, `android-app/`)

## Critical Baseline Issues Verified in Code
1. **Hardcoded Razorpay secrets in `src/lib/constants.ts`** (imported client-side).
2. **Permissive `firestore.rules` and `storage.rules`** allowing cross-user reads/writes.
3. **SSRF vulnerability in `src/app/api/pdf-proxy/route.ts`**.
4. **Client-supplied payment amount in `/api/payment/create-order`**, no idempotency or payment ledger in `/api/payment/verify` and `/api/payment/webhook`, and `totalExamsTaken: 0` reset on upgrade.
5. **`checkIsPro` entitlement mismatch** blocking MTS Pro users from Postman and PA Pro users from MTS/Postman despite advertised benefits.
6. **Mobile UX issues:** 17+ sidebar links, no bottom nav, repeated course selection on `/dashboard`, expanded syllabus wall on `/dashboard/syllabus`, promotional bloat & static "Coming Soon" video card in `TopicHubModal`, `userScalable: false` blocking pinch-zoom, missing Tamil/Hindi fonts, floating `SocialLinksSidebar`, mandatory 8-digit Employee ID modal blocking entry.
