# 47 — External Dependencies & Owner Decisions Required

| # | Dependency | Status | Impact | Required Owner Action |
|---|---|---|---|---|
| 1 | **Live Razorpay Secret Rotation** | **PENDING OWNER (P0)** | Previously exposed secrets in `master` Git history must be rotated | Rotate `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET` in Razorpay Dashboard + Cloud Secret Manager ([22_RAZORPAY_SECURITY_REMEDIATION.md](./22_RAZORPAY_SECURITY_REMEDIATION.md)). |
| 2 | **Private Cloud Staging (`anjalkaran-staging`)** | **BLOCKED** | Hosted staging URL unavailable (`firebase login --reauth` needed) | Re-authenticate Firebase CLI, approve isolated `anjalkaran-staging` project, configure `apphosting.staging.yaml` secrets. |
| 3 | **Cloudflare Stream Staging Keys** | **BLOCKED (MOCK VERIFIED locally)** | Protected video uses local staging mock provider | Supply `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`. |
| 4 | **Razorpay Test-Mode Keys (`rzp_test_*`)** | **BLOCKED (Webhook API verified locally)** | Interactive Razorpay test-card modal not yet tested | Supply staging `rzp_test_*` keys in staging env. |
| 5 | **Draft Premium Pricing Activation** | **DRAFT (`isLive: false`)** | ₹199/30d, ₹499/90d, ₹899/180d, ₹1,499/365d remain inactive | Explicit owner commercial sign-off required before enabling. |
| 6 | **Production Cutover (`academy-v2` → `master`)** | **NOT AUTHORISED** | Live production untouched | Requires owner visual acceptance, backup + restore rehearsal, and written go-live approval. |
