# Stage 7 — Owner External Credential Setup Guide (Secure Staging Only)

**Security Rule:** Never paste secret keys into chat, Git, or source files. Store secrets ONLY in Google Cloud Secret Manager (for `anjalkaran-staging`) or local gitignored `.env.staging.local`.

## 1. Cloudflare Stream Setup (5 Required + 1 Optional Variable)
1. Log in to [dash.cloudflare.com](https://dash.cloudflare.com) → **Stream** (enable Stream after reviewing `77_CLOUD_STAGING_COST_ESTIMATE.md`).
2. **Account Identifier (Required, non-secret):** Copy `Account ID` from right sidebar → store as `CLOUDFLARE_ACCOUNT_ID`.
3. **Customer Code (Required, non-secret):** In Stream → Settings, copy subdomain `customer-<CODE>.cloudflarestream.com` → store `<CODE>` as `CLOUDFLARE_STREAM_CUSTOMER_CODE`.
4. **Restricted API Token (Required, SECRET):** My Profile → API Tokens → Create Custom Token → Permission: `Account -> Stream -> Edit` scoped ONLY to your account → store as `CLOUDFLARE_STREAM_API_TOKEN`.
5. **Signed Playback Key (Required, 2 entries — ID + SECRET):** Generate a Stream Signing Key via Cloudflare API (`POST /accounts/{id}/stream/keys`) → store `id` as `CLOUDFLARE_STREAM_SIGNING_KEY_ID` and base64-encoded PEM as `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`.
6. **Allowed Origins (Optional — defaults to `anjalkaran.in,staging.anjalkaran.in`):** Set `CLOUDFLARE_ALLOWED_ORIGINS=staging.anjalkaran.in` for staging origin-locking.

*Reconciliation Note:* Total = **5 required** Cloudflare variables (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN`, `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`) + **1 optional** variable (`CLOUDFLARE_ALLOWED_ORIGINS`).

## 2. Razorpay Test-Mode Setup (Staging Only)
1. Log in to Razorpay Dashboard and switch the top toggle to **Test Mode** (orange banner).
2. Settings → API Keys → Generate Test Key → store `rzp_test_*` as `RAZORPAY_KEY_ID` & `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and secret as `RAZORPAY_KEY_SECRET`.
3. Settings → Webhooks → Add New Webhook (`https://staging.anjalkaran.in/api/payment/webhook`, events: `payment.captured`, `payment.failed`, `order.paid`) → store secret as `RAZORPAY_WEBHOOK_SECRET`.
4. Verify in staging that no `rzp_live_*` key is present (application hard-rejects `rzp_live_*` in staging).
