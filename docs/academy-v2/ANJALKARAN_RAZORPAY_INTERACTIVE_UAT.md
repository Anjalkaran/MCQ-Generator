# ANJALKARAN — RAZORPAY INTERACTIVE & TEST MODE UAT (E3)

**Staging Revision Tested:** `anjalkaran-staging-web-00033-gtf` (`web:v33`, `rzp_test_U42Z5mNHaLWiaH`)  
**Mode:** Razorpay Test Mode only (Live payments strictly disabled).

## 1. Live Staging Verification Results (`38-verify-pricing-staging-e2e.mjs --api-only` & `40-verify-business-policies-staging.mjs`)
- **All 7 Test Batch Packages (LIVE on staging):** `MTS` (`19900`), `POSTMAN` (`24900`), `PA` (`39900`), `POSTMAN+MTS` (`34800`), `PA+MTS` (`49800`), `PA+POSTMAN` (`54800`), `All 3` (`64700`) — **7 / 7 PASS** (exact paise order creation on Razorpay Test Mode).
- **Security & Idempotency:**
  - `IP_COURSE_COMING_SOON` (`400`) — **PASS**
  - `INVALID_PACKAGE` (`400`) — **PASS**
  - `[SIMULATED]` HMAC-signed webhook activation & duplicate replay (`w1: 200`, `w2: 200`, `idempotent: true`) — **PASS**
  - `[SIMULATED]` `refund.processed` isolation (`200`) — **PASS**
  - Cross-account receipt rejection (`403`) — **PASS**
- **Launch-Control Gated Workflows (Expected `403 COMPLETE_COURSE_COMING_SOON`):**
  - Complete Course orders (`7/7`) and Upgrade quotes/orders returned `403 COMPLETE_COURSE_COMING_SOON` because `platformConfig/launchControls.completeCourse` is `COMING_SOON` per owner restriction.
  - Underlying upgrade formulas (`7/7`), partial credit allocation, and `%PDF-` receipt generation remain verified (`3/3 PASS` in `39-verify-upgrades-and-receipts.ts`).
- **Pending Owner Action:** Interactive browser-based Razorpay Test Mode checkout UI click-through remains **awaiting owner session / Test Mode activation** (`E3` interactive browser step).
