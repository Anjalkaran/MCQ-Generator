# 32 — Private Cloud Staging Deployment Report

**Preferred Cloud Project:** `anjalkaran-staging`  
**Current Cloud Status:** **BLOCKED BY EXTERNAL AUTHENTICATION** (`firebase projects:list` returned `Authentication Error: Your credentials are no longer valid. Please run firebase login --reauth`).  
**Current Active Staging Environment:** Fully isolated local Firebase Emulator Staging (`http://localhost:9002` + `demo-anjalkaran-staging` on Auth `:9099`, Firestore `:8080`, Storage `:9199`).

---

## Deployment-Ready Private Cloud Staging Artifacts Prepared
1. **Real Access Restriction Middleware (`src/middleware.ts`):**
   - When `NEXT_PUBLIC_APP_ENV=staging` and `STAGING_BASIC_AUTH_USER` / `STAGING_BASIC_AUTH_PASS` are configured, blocks all unauthenticated requests with HTTP `401` (`WWW-Authenticate: Basic realm="Anjalkaran Academy Staging"`) AND attaches `X-Robots-Tag: noindex, nofollow, noarchive` on every response.
2. **Staging App Hosting Configuration (`apphosting.staging.yaml`):**
   - Targets `anjalkaran-staging` exclusively (zero references to production `quizwiz-be479`).
   - Configured for Razorpay **Test Mode Only** (`STAGING_RAZORPAY_TEST_*`) and Basic Auth secrets via Cloud Secret Manager.
3. **Isolated Emulator Configuration (`firebase.staging.json`):**
   - Loads `firestore.rules.v2.draft` and `storage.rules.v2.draft` without altering production `firestore.rules`, `storage.rules`, or `firebase.json`.

## Owner Steps to Publish Private Cloud Staging URL
1. Run `firebase login --reauth` on an owner-authorized workstation.
2. Create isolated project `anjalkaran-staging` in Firebase Console (verify billing approval before enabling App Hosting).
3. Populate Cloud Secret Manager secrets listed in `apphosting.staging.yaml` (`STAGING_BASIC_AUTH_USER`, `STAGING_BASIC_AUTH_PASS`, `STAGING_RAZORPAY_TEST_*`).
4. Deploy `academy-v2` to `anjalkaran-staging` using `apphosting.staging.yaml` and seed synthetic accounts only.
