# 28 — Remaining Implementation Gaps & External Blockers

## 1. Blocked by External Owner Configuration / Permissions
1. **Private Cloud Staging URL (Firebase Staging Project):** Creating a separate cloud Firebase project (`anjalkaran-staging`) and Firebase App Hosting backend requires owner billing/IAM authorization. Currently running in a fully isolated local Firebase Emulator staging environment (`http://localhost:9002` + `demo-anjalkaran-staging`).
2. **Live Cloudflare Stream Protected Streaming:** Provider adapter (`src/lib/video/provider.ts`) and `/api/video/playback-token` are implemented; live RS256 signed playback requires `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, and `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`.
3. **Live Razorpay Test-Mode Checkout Modal:** Requires `rzp_test_*` key ID and secret in staging env to test interactive Razorpay test card flows (success/fail/cancel).
4. **Live Razorpay Secret Rotation (P0):** Owner must rotate production `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` per [22_RAZORPAY_SECURITY_REMEDIATION.md](./22_RAZORPAY_SECURITY_REMEDIATION.md).

## 2. Functional Enhancements Recommended Before Production Cutover
1. **Study Planner UI Upgrade:** Wire the new configurable durations (`15, 20, 30, 45, 60, 90` days + custom exam date + daily study time `15m–3h`) from `src/lib/planner-generator.ts` into the `src/app/dashboard/study-planner/page.tsx` creation modal.
2. **Amendment Centre & PYQ Admin CRUD:** Add dedicated Admin Panel tabs for adding/approving `amendments` and `pyqPapers` in Firestore (currently student pages render verified reference content + existing PYQ mock bank).
3. **Exam Reload & Offline Recovery Automated E2E:** Run Playwright E2E test simulating mid-exam browser refresh, temporary offline state, and automatic timer expiry submission.
4. **Legacy TypeScript Cleanup:** Resolve pre-existing TypeScript errors in untouched legacy files (`src/ai/flows/generate-mock-test.ts`, `src/app/dashboard/search/page.tsx`, `src/components/admin/reasoning-bank-management.tsx`, `src/components/mcq/create-mcq-form.tsx`) so `ignoreBuildErrors: true` can be removed from `next.config.js`.
5. **Real-Device & Lighthouse Mobile Audit:** Capture Lighthouse Mobile scores (Performance/Accessibility/Best Practices/SEO) and test on physical Android Chrome & iOS Safari once cloud staging URL is live.
