# Stage 7 — Production Razorpay Credential Rotation Plan (Separate Owner Authorization Required)

- **Status:** **PENDING SEPARATE OWNER AUTHORIZATION (NOT EXECUTED UNDER STAGE 7)**
- **Reference:** `docs/academy-v2/22_RAZORPAY_SECURITY_REMEDIATION.md`

## Controlled Rotation Runbook
1. **Dependency Inventory:** Production App Hosting / Cloud Functions reading `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`.
2. **Replacement Window:** Schedule a low-traffic window (e.g., 02:00 IST) to minimize payment interruption risk.
3. **Key Rotation:** Generate new Live API Key pair in Razorpay Dashboard → update production Secret Manager → roll out new App Hosting revision → smoke-test order creation → deactivate compromised old key immediately.
4. **Webhook Secret Rotation:** Update webhook secret in Razorpay Live Dashboard + Secret Manager simultaneously; monitor `paymentEvents` for any retried legacy webhook deliveries and reconcile via Razorpay Orders API if needed.
5. **Existing Subscriptions Impact:** Zero impact on active student subscriptions (`users/{uid}` and `payments/*` remain untouched).
6. **Rollback:** Keep previous secret version disabled (not deleted) during the 15-minute verification window only if rollback is required (rotate again if compromised).
