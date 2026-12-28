# Stage 7 — Firebase Staging Configuration Report (`anjalkaran-staging`)

- **Current Status:** **BLOCKED (Awaiting Owner `firebase login --reauth` & Cloud Resource Approval)**
- **Verification Executed:** Ran `npx firebase projects:list` (read-only). CLI returned `Authentication Error: Your credentials are no longer valid. Please run firebase login --reauth`.
- **Project ID Availability:** Cannot be confirmed until owner authenticates CLI or checks Firebase Console for `anjalkaran-staging`.

## Isolation Safeguards Already Implemented in Codebase
- `firebase.staging.json`: Points strictly to `firestore.rules.v2.draft`, `storage.rules.v2.draft`, and isolated emulator/project settings.
- `apphosting.staging.yaml`: Dedicated App Hosting config with `NEXT_PUBLIC_APP_ENV=staging`.
- `src/middleware.ts`: Enforces HTTP Basic Auth (`STAGING_ACCESS_USERNAME` / `STAGING_ACCESS_PASSWORD`) + `X-Robots-Tag: noindex, nofollow` whenever `NEXT_PUBLIC_APP_ENV=staging`.
- `src/app/api/payment/create-order/route.ts`: Hard-blocks `rzp_live_*` credentials in staging (`403 LIVE_KEY_FORBIDDEN_IN_STAGING`).
- Synthetic test accounts: 12 isolated accounts (`*.staging.anjalkaran.local`) — zero production student PII copied.
