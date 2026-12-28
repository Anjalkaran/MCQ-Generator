# Stage 8 — Cloud Staging Deployment Report (`anjalkaran-staging`)

- **Live Cloud Staging Deployment Status:** `BLOCKED`
- **Authenticated Staging URL:** `NOT AVAILABLE YET (BLOCKED pending owner firebase login --reauth & billing approval)`

## Exact Blocker
- Executing `npx firebase projects:list` returned `Authentication Error: Your credentials are no longer valid. Please run firebase login --reauth`.
- No Firebase project (`anjalkaran-staging`), Cloud Run/App Hosting backend, or billable cloud resource has been created without owner reauthentication and explicit billing confirmation.
- Once the owner authenticates Firebase CLI and confirms the ~$6–$12/mo budget (`77_CLOUD_STAGING_COST_ESTIMATE.md`), deployment from `academy-v2` using `firebase.staging.json` and `apphosting.staging.yaml` can proceed immediately.
