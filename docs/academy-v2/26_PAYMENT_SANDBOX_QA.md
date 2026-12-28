# 26 — Payment Sandbox & Subscription Entitlement QA Report

**Branch:** `academy-v2`  
**Environment:** Isolated Staging Emulator (`demo-anjalkaran-staging`) + `http://localhost:9002`  
**Test Runner:** `scripts/test-staging-apis.ts` & `scripts/verify-academy-v2.ts`  
**Financial Safety:** Zero real transactions executed; Razorpay live keys not invoked.

---

## 1. Automated Payment & Protection API Results (**8 / 8 PASSED**)

| # | Test Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| 1 | `/api/pdf-proxy` SSRF guard against metadata IP (`169.254.169.254`) | `403` | `403` | **PASS** |
| 2 | `/api/payment/create-order` blocks DRAFT `premium_30d` plan & ignores client `amount: 1` | `400` | `400` | **PASS** |
| 3 | `/api/payment/webhook` rejects invalid HMAC signature | `400` | `400` | **PASS** |
| 4 | `/api/payment/webhook` valid `payment.captured` upgrades student, preserves `totalExamsTaken`, writes `payments/{id}` ledger | `200 success` | `200` | **PASS** |
| 5 | `/api/payment/webhook` replay of identical `payment.captured` event | `200 idempotent: true` | `200 idempotent: true` | **PASS** |
| 6 | `/api/video/playback-token` authorizes Free YouTube class for free student | `200 authorized: true` | `200` | **PASS** |
| 7 | `/api/video/playback-token` blocks Expired subscriber from Premium class | `403 SUBSCRIPTION_EXPIRED` | `403` | **PASS** |
| 8 | `/api/video/playback-token` authorizes Premium student with opaque watermark (`AA-XXXX-XXXX`) & `allowDownload: false` | `200 authorized: true` | `200` | **PASS** |

---

## 2. Subscription Entitlement Comparison Table (Live vs Draft)

| Plan ID | Name | Status | Price (INR) | Validity | Exams Included | Video Classes | Mock & Topic MCQs |
|---|---|---|---|---|---|---|---|
| `free` | Free Starter | **LIVE** | ₹0 | Unlimited | Selected Exam | Free Demo Only | Sample / Daily |
| `mts_monthly` | MTS Monthly Pro | **LIVE** | ₹99 | 1 Calendar Month | MTS + Postman | Free Demo Only | Unlimited |
| `postman_monthly` | Postman / MG Monthly Pro | **LIVE** | ₹99 | 1 Calendar Month | MTS + Postman | Free Demo Only | Unlimited |
| `pa_monthly` | PA / SA Monthly Pro | **LIVE** | ₹199 | 1 Calendar Month | PA/SA + Postman + MTS | Free Demo Only | Unlimited |
| `premium_30d` | Premium 30 Days | **DRAFT** | ₹199 | 30 Fixed Days | MTS + Postman + PA | **All Protected Premium** | Unlimited |
| `premium_90d` | Premium 90 Days | **DRAFT** | ₹499 | 90 Fixed Days | MTS + Postman + PA | **All Protected Premium** | Unlimited |
| `premium_180d` | Premium 180 Days | **DRAFT** | ₹899 | 180 Fixed Days | MTS + Postman + PA | **All Protected Premium** | Unlimited |
| `premium_365d` | Premium 365 Days | **DRAFT** | ₹1,499 | 365 Fixed Days | MTS + Postman + PA | **All Protected Premium** | Unlimited |

## 3. Pending Live Razorpay Test-Mode Checkout Tests
- End-to-end Razorpay Checkout modal UI test (test card success, failure, user cancellation) requires Razorpay Test Mode credentials (`rzp_test_*`) configured in staging environment variables.
