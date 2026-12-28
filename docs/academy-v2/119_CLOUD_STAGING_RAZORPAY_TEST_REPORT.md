# ANJALKARAN ACADEMY 2.0 — RAZORPAY TEST-MODE CLOUD STAGING REPORT

**Date:** 2026-12-20  
**Branch:** `academy-v2` (Production `master`, `quizwiz-be479`, and Live Mode ₹99/₹199 Pro plans completely untouched)  
**Cloud Run Revision:** `anjalkaran-staging-web-00003-q25` (`v4`, `asia-south1`, `min-instances=0`)  
**Staging Checkout URL:** `https://anjalkaran-staging.web.app/dashboard/upgrade`  
**Razorpay Test Mode Webhook URL:** `https://anjalkaran-staging.web.app/api/payment/webhook`  
**Real `A-EP001` Status:** Preserved strictly as `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`)  
**Secrets & Signed URLs:** Strictly redacted across all logs, JSON evidence, Git commits, and reports.

---

## 1. Credential Validation & Secret Manager Status

- **Local Validation:** `.env.razorpay-test.local` validated (`RAZORPAY_KEY_ID` verified `rzp_test_*` prefix; `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` present; live Razorpay Test API auth verified `HTTP 200`; zero secret values printed).
- **Google Cloud Secret Manager (`anjalkaran-staging`):** Stored `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (values hidden) and mounted into Cloud Run `anjalkaran-staging-web` revision `00003-q25`.
- **Production Safety:** Existing production ₹99 / ₹199 Pro plans remain unchanged; Premium production pricing remains inactive (`isLive: false` in production; `premium_30d` enabled exclusively when `NEXT_PUBLIC_APP_ENV === 'staging'`).

---

## 2. Exact Razorpay Test Mode Webhook Configuration

Configure **ONLY in Razorpay Dashboard → Test Mode → Developers → Webhooks → Add New Webhook**:
- **Webhook URL:** `https://anjalkaran-staging.web.app/api/payment/webhook`
- **Secret:** Your staging-only `RAZORPAY_WEBHOOK_SECRET` saved in `.env.razorpay-test.local`
- **Required Active Events:**
  1. `payment.captured`
  2. `order.paid`
  3. `payment.failed`
  4. `refund.created` *(optional: `payment.refunded` also handled identically)*

---

## 3. Verified Cloud Staging & Live Razorpay Test API Results (`9/9 PASS`)

Evidence: `docs/academy-v2/118_CLOUD_STAGING_RAZORPAY_TEST_EVIDENCE.json`

| # | Check | Classification | Verified Result |
| :-: | :--- | :--- | :--- |
| 1 | MTS Pro ₹99 order creation (client `amount: 1` ignored) | **PASS — LIVE RAZORPAY TEST API** | Real order `order_UEG9c7wKUbDGaC`, `9900` paise, `INR` |
| 2 | Staging Premium 30d ₹199 order creation | **PASS — LIVE RAZORPAY TEST API** | Real order `order_UEG9cmkx4il6Q6`, `19900` paise, `INR` |
| 3 | Invalid payment signature on `/api/payment/verify` | **PASS — CLOUD STAGING** | `HTTP 400 INVALID_PAYMENT_SIGNATURE` |
| 4 | Webhook `POST` bypasses Basic Auth & rejects missing sig | **PASS — CLOUD STAGING** | `HTTP 400`, `WWW-Authenticate: null` |
| 5 | Webhook rejects invalid HMAC signature | **PASS — CLOUD STAGING** | `HTTP 401` (constant-time `crypto.timingSafeEqual`) |
| 6 | Signed `payment.failed` webhook | **PASS — CLOUD STAGING SIGNED WEBHOOK** | `HTTP 200 (recorded)`, Premium R2 video stays `HTTP 403` |
| 7 | Signed `payment.captured` + duplicate webhook replay | **PASS — CLOUD STAGING SIGNED WEBHOOK** | 1st `HTTP 200 (success)`, 2nd `HTTP 200 (idempotent: true)` |
| 8 | Live Cloudflare R2 video unlocked after activation | **PASS — CLOUD STAGING + LIVE R2** | `HTTP 200`, `provider=cloudflare_r2`, `isStagingMock=false` |
| 9 | Signed `refund.created` revokes entitlement & re-locks R2 | **PASS — CLOUD STAGING SIGNED WEBHOOK** | `HTTP 200 (recorded)`, R2 video immediately `HTTP 403` |

---

## 4. Honest Distinction — Pending Owner Interactive Test-Mode Verification

> **Important:** The signed webhook tests above verify our deployed Cloud Staging server code and real Razorpay Test Mode order creation (`order_UEG9c7wKUbDGaC`, `order_UEG9cmkx4il6Q6`), but do **not** replace interactive browser checkout + Razorpay-originated webhook delivery.

### Step-by-Step Owner Interactive Test Instructions
1. In **Razorpay Dashboard (Test Mode)**, save the webhook URL `https://anjalkaran-staging.web.app/api/payment/webhook` with the 4 events above and your staging secret.
2. Open `https://anjalkaran-staging.web.app/dashboard/upgrade` (enter staging Basic Auth from `.staging-cloud-access.local`, then sign in as `mts.free@staging.anjalkaran.local`).
3. Test all 3 Razorpay Checkout Test Mode outcomes:
   - **Cancelled payment:** Open Razorpay Checkout modal and close it (`X`) → confirm no upgrade occurs.
   - **Failed payment:** Choose UPI / Card → select Razorpay's built-in **Failure** simulator → confirm `payment.failed` is logged in Razorpay Webhooks & no upgrade occurs.
   - **Successful payment:** Choose UPI (`success@razorpay`) or Test Card → select **Success** → confirm automatic subscription activation, receipt in Profile → Payment History, and `200 OK` delivery in Razorpay Dashboard → Webhooks → Logs.
4. For Premium video access verification after successful payment, check `/dashboard/video-classes` (`STG-R2-TRILINGUAL`).

**Stopped cleanly at the Owner Acceptance Gate.** No merge to `master`, no production deployment, no Live Mode changes, and `A-EP001` remains `DRAFT`.
