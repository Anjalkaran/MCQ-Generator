# Stage 6 — Dedicated Cloud Staging Setup Guide (`anjalkaran-staging`)

- **Proposed Project ID:** `anjalkaran-staging`
- **Current Status:** **READY FOR OWNER APPROVAL** (No cloud project or billable resources created without explicit authorization)
- **Prepared Config Files:** `firebase.staging.json`, `apphosting.staging.yaml`, `firestore.rules.v2.draft`, `storage.rules.v2.draft`, `src/middleware.ts` (Basic Auth + `X-Robots-Tag: noindex, nofollow` staging gate)

## Isolation Safeguards
- Separate Firebase project (`anjalkaran-staging`), separate Auth, separate Firestore, separate Storage, separate App Hosting backend.
- Zero connection to production Firestore or production Razorpay live keys.
- `NEXT_PUBLIC_APP_ENV=staging` activates staging Basic Auth gate (`STAGING_ACCESS_USERNAME` / `STAGING_ACCESS_PASSWORD`) and `noindex` headers so staging is inaccessible to public search engines and unauthorized users.

## Step-by-Step Owner Activation Runbook (Only After Approval)
1. Create Firebase project `anjalkaran-staging` in Firebase Console (enable Auth Email/Password + Google, Firestore Native Mode in `asia-south1`, Cloud Storage).
2. Deploy draft rules to staging ONLY:
   `firebase use anjalkaran-staging && firebase deploy --only firestore:rules,storage --config firebase.staging.json`
3. Configure App Hosting backend from branch `academy-v2` using `apphosting.staging.yaml` with staging-only secrets (Firebase staging config, Razorpay **Test Mode** keys, Cloudflare Stream staging/pilot credentials, and `STAGING_ACCESS_*` Basic Auth).
4. Seed synthetic accounts ONLY (`npx tsx scripts/seed-staging-emulator.ts` adapted for staging admin credentials) — never copy live student PII.
