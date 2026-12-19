# 20 — Owner Decisions & External Configuration Required

| # | Decision / Action | Priority | Status | Notes |
|---|-------------------|----------|--------|-------|
| 1 | **Rotate Razorpay Live API Secret & Webhook Secret** | **P0 (Urgent)** | Pending Owner | Live secrets were previously hardcoded as fallbacks in `src/lib/constants.ts`. Rotate in Razorpay Dashboard and update Cloud Secret Manager. |
| 2 | **Select Protected Video Provider & Provide Staging Credentials** | P1 | Pending Owner | Cloudflare Stream recommended (see `07_VIDEO_PROVIDER_COMPARISON.md`). Staging uses a clearly labelled mock/HLS provider until credentials are configured. |
| 3 | **Approve Draft Subscription Plans & Pricing** | P1 | Pending Owner | Draft plans prepared: Free (₹0), Pro (₹99/mo), Premium (₹199/30d, ₹499/90d, ₹899/180d, ₹1,499/365d). Live checkout pricing unchanged until approved. |
| 4 | **Approve New Firestore & Storage Security Rules** | P1 | Pending Owner | Strict RBAC rules drafted in `docs/academy-v2/14_SECURITY_REVIEW.md` and `firestore.rules.v2.draft` — do not deploy to production without staging verification & approval. |
| 5 | **Confirm Employee ID Registration Policy** | P2 | Recommended | Academy 2.0 removes the mandatory 8-digit Employee ID wall on dashboard entry and makes Employee ID optional in Profile with clear explanation. |
| 6 | **Approve New Concurrent Device Limit for Existing Paid Users** | P2 | Pending Owner | Configured at 2 registered devices / 1 simultaneous premium stream (configurable; not enforced on legacy Pro users without approval). |
| 7 | **Approve Production Release Cutover** | P0 | Pending Owner | Requires backup verification, restore rehearsal, and staging UAT sign-off. |
