# Stage 6 — Razorpay Test-Mode Readiness Report

- **API Routes:** `/api/payment/create-order`, `/api/payment/verify`, `/api/payment/webhook`
- **Plan Catalog:** `src/lib/plans.ts` (live ₹99 MTS/Postman & ₹199 PA/SA Pro plans preserved; Premium tiers strictly `isLive: false` DRAFT)
- **Emulator Sandbox Verification (`test-staging-apis.ts`):** **PASS** (DRAFT plan rejection, invalid HMAC signature rejection, valid `payment.captured` activation & ledger write, replay idempotency)
- **Real Razorpay Test-Mode Interactive Checkout:** **PENDING OWNER TEST-MODE CREDENTIALS**

## Required Owner Configuration for Real Razorpay Test-Mode QA
1. Generate **Test Mode** API keys (`rzp_test_*` + secret) in Razorpay Dashboard (Test Mode toggle ON).
2. Configure staging webhook URL pointing to `https://staging.anjalkaran.in/api/payment/webhook` with a dedicated staging `RAZORPAY_WEBHOOK_SECRET`.
3. Set in staging secret manager only (never in Git or production):
   - `RAZORPAY_KEY_ID` (`rzp_test_...`)
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID` (`rzp_test_...`)
4. **Urgent Live Security Note:** Previously identified hardcoded live credentials (`22_RAZORPAY_SECURITY_REMEDIATION.md`) still require owner-authorized rotation in Razorpay Live Dashboard before production cutover.
