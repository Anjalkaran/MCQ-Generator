# Stage 7 — Razorpay Test-Mode Acceptance

- **Real Razorpay Test-Mode Interactive Checkout:** **BLOCKED (Awaiting Owner `rzp_test_*` & Staging Webhook Credentials)**
- **Staging Guardrails & Emulator Webhook Sandbox:** **PASS**

## Verified Controls
- **Staging Live-Key Blocker (`src/app/api/payment/create-order/route.ts`):** Rejects `rzp_live_*` credentials in staging with `403 LIVE_KEY_FORBIDDEN_IN_STAGING`.
- **Plan Pricing Preservation:** Existing ₹99 (MTS/Postman) and ₹199 (PA/SA) Pro plans preserved; proposed Premium tiers remain `isLive: false` (`DRAFT`, rejected by `/api/payment/create-order`).
- **Webhook HMAC & Idempotency (`test-staging-apis.ts` `8/8 PASS`):** Invalid HMAC rejected, valid `payment.captured` activates subscription & writes `payments` ledger, replayed event safely ignored.
- **Blocked Scenarios (Pending Owner `rzp_test_*` Keys):** Live interactive Razorpay test modal flows (success, failure, cancel, interrupted frontend, delayed/out-of-order webhook from Razorpay servers).
