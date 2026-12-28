# 14 — Security Review & Hardening Report

## Remediated in `academy-v2`
1. **Removed Hardcoded Razorpay Secrets (`src/lib/constants.ts`):** Removed live fallback strings for `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. **Owner MUST rotate both secrets in Razorpay Dashboard & Cloud Secret Manager.**
2. **Hardened PDF Proxy (`src/app/api/pdf-proxy/route.ts`):** Enforced HTTPS-only allowlist (`firebasestorage.googleapis.com`, `storage.googleapis.com`) to eliminate SSRF.
3. **Server-Authoritative Payment Pricing (`src/app/api/payment/create-order/route.ts`):** Server derives order amount strictly from `SUBSCRIPTION_PLANS`; ignores client-supplied `amount`.
4. **Idempotent Payment Verification & Webhooks (`src/app/api/payment/{verify,webhook}/route.ts`):** Uses `payments/{paymentId}` doc ID to prevent duplicate activation, writes immutable ledger records, and stops resetting `totalExamsTaken`.
5. **Protected Video Playback API (`src/app/api/video/playback-token/route.ts`):** Verifies subscription status & expiry server-side before issuing short-lived signed playback descriptors and opaque masked watermark references (`AA-XXXX-XXXX`, never exposing phone/email/employeeId).
6. **Draft RBAC Security Rules (`firestore.rules.v2.draft`, `storage.rules.v2.draft`):** Prepared strict least-privilege rules preventing students from reading/writing other students' records or escalating `isPro`/`proValidUntil`. **Pending staging verification & owner approval before deployment.**

## Remaining Owner Security Actions
- Rotate live Razorpay secret & webhook secret.
- Remove `public/live-test-question-paper-1.json` from public static hosting once verified no legacy client fetches it directly.
- Set Firebase Auth custom claim `admin: true` for admin accounts to complement email allowlist.
- Review and approve deployment of `firestore.rules.v2.draft` and `storage.rules.v2.draft`.
