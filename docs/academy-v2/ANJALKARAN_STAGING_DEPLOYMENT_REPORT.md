# ANJALKARAN — STAGING DEPLOYMENT REPORT (E2)

**Staging Firebase Project:** `anjalkaran-staging`  
**Cloud Run Service:** `anjalkaran-staging-web` (`asia-south1`)  
**Deployed Revision:** `anjalkaran-staging-web-00033-gtf`  
**Container Image:** `asia-south1-docker.pkg.dev/anjalkaran-staging/anjalkaran-staging-repo/web:v33`  
**Image Digest:** `sha256:eca7be424f33631f8b02daae7d837b99ab60ecf8ebb410bd8628f32eec1ef5a8`  
**Cloud Build ID:** `7b762236-282d-476d-a818-94c15b90811f` (`SUCCESS`, `6m30s`)

## Isolation & Security Verification
- **Firestore Rules:** Deployed hardened `firestore.rules` to `anjalkaran-staging` (`Deploy complete!`). (Firebase Storage is not initialized on `anjalkaran-staging`; staging uses Cloudflare R2.)
- **Environment & Secrets:** `NEXT_PUBLIC_APP_ENV=staging`, `FIREBASE_PROJECT_ID=anjalkaran-staging`, `NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_U42Z5mNHaLWiaH` (Test Mode only); R2, Basic Auth, and Razorpay secrets bound via `SecretManager`.
- **Access & Indexing Protection:** Unauthenticated `GET https://anjalkaran-staging.web.app/` returned **`401`** with header **`X-Robots-Tag: noindex, nofollow, noarchive`**.
