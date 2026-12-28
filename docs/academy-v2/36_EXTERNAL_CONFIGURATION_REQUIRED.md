# 36 — External Configuration & Owner Approvals Required

No paid services were purchased, no production secrets were altered, and no production deployments were executed.

| # | Item | Priority | Current Status | Required Owner Action |
|---|---|---|---|---|
| 1 | **Rotate Live Razorpay Secrets** | **P0 (Urgent)** | Pending Owner | Rotate `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET` in Razorpay Live Dashboard + Cloud Secret Manager (see [22_RAZORPAY_SECURITY_REMEDIATION.md](./22_RAZORPAY_SECURITY_REMEDIATION.md)). |
| 2 | **Private Cloud Staging Project (`anjalkaran-staging`)** | P1 | Blocked (`firebase login --reauth` required) | Re-authenticate Firebase CLI, create `anjalkaran-staging`, set Cloud Secret Manager values from `apphosting.staging.yaml`, and authorize staging deploy. |
| 3 | **Cloudflare Stream Staging Credentials** | P1 | Blocked (Staging Mock active) | Supply `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, and `CLOUDFLARE_STREAM_SIGNING_KEY_PEM` to activate live protected video playback. |
| 4 | **Razorpay Test-Mode Credentials** | P1 | Blocked (Webhook tests passed locally) | Supply `rzp_test_*` key ID, secret, and test webhook secret for interactive staging checkout modal tests. |
| 5 | **Draft Premium Pricing Approval** | P2 | DRAFT (`isLive: false`) | Explicitly approve ₹199 (30d), ₹499 (90d), ₹899 (180d), ₹1,499 (365d) before enabling on live checkout. |
| 6 | **Firestore & Storage Rules Production Cutover** | P1 | Drafted & 20/20 Emulator-Tested | Approve deploying `firestore.rules.v2.draft` and `storage.rules.v2.draft` after staging UAT sign-off. |
| 7 | **Production Merge (`academy-v2` → `master`)** | P0 | **NOT AUTHORISED** | Requires owner visual acceptance, backup + restore rehearsal, and explicit written go-live approval. |
