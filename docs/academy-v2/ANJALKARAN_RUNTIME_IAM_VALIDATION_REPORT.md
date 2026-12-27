# ANJALKARAN — RUNTIME IAM VALIDATION REPORT

**Date:** 27 December 2026
**Project:** `quizwiz-be479`
**App Hosting Backend:** `anjalkaran-new` (`us-east4`)
**Runtime Service Account:** `firebase-app-hosting-compute@quizwiz-be479.iam.gserviceaccount.com`

---

## 1. Least-Privilege Secret Manager IAM Bindings

Granted `roles/secretmanager.secretAccessor` **individually** on only the six server-only `R2_*` secrets (preserving all existing IAM bindings, secret versions, and project-level roles without granting `Secret Manager Admin`, `Owner`, or `Editor`):

| Secret Name | `apphosting.yaml` Availability | Runtime SA `secretAccessor` |
|---|---|---|
| `R2_ACCOUNT_ID` | `RUNTIME` | **GRANTED & VERIFIED** |
| `R2_ACCESS_KEY_ID` | `RUNTIME` | **GRANTED & VERIFIED** (`etag: BwZjnyjyzx4=`) |
| `R2_SECRET_ACCESS_KEY` | `RUNTIME` | **GRANTED & VERIFIED** |
| `R2_BUCKET_NAME` | `RUNTIME` | **GRANTED & VERIFIED** |
| `R2_ENDPOINT` | `RUNTIME` | **GRANTED & VERIFIED** |
| `R2_SIGNED_URL_TTL_SECONDS` | `RUNTIME` | **GRANTED & VERIFIED** |

---

## 2. Exposure Safeguards

- Zero `R2_*` variables are prefixed with `NEXT_PUBLIC_*`.
- `availability: [RUNTIME]` prevents build-time baking into client bundles.
- No secret values are printed in logs, Git commits, or reports.
- Confirmed zero staging references (`anjalkaran-videos-staging`, `anjalkaran-staging`, `rzp_test_`) in `apphosting.yaml` or `src/lib/cutover/pilot-gate.ts`.
