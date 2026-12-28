# Stage 7 — Payment Security Verification

- **Code & Emulator Controls:** **PASS**
- **Live Test-Mode Provider Run:** **BLOCKED (Pending `rzp_test_*` Keys)**

## Verified Payment Security Checklist
- Server-side order creation derives amount strictly from trusted `SUBSCRIPTION_PLANS` (`create-order/route.ts`).
- Currency locked to `INR`; DRAFT plans rejected (`400`).
- Staging environment hard-blocks `rzp_live_*` keys (`403 LIVE_KEY_FORBIDDEN_IN_STAGING`).
- Payment verification & webhook routes validate HMAC-SHA256 signatures server-side (`verify/route.ts`, `webhook/route.ts`).
- Client-side `users/{uid}` entitlement fields (`isPro`, `planTier`, `proValidUntil`) and `payments/*` writes strictly denied by `firestore.rules.v2.draft` (`20/20 PASS`).
- Zero secret keys exposed in browser bundles, logs, or screenshots.
