# Stage 8 — Stage 7 Evidence & Configuration Reconciliation Report

- **Status:** `PASS — LOCAL`
- **Recoverable Stage 7 Tag:** `stage7-baseline-f1934f1d` (points to `f1934f1d`)

## 1. Commit Hash Discrepancy (`fa1bd182` vs `f1934f1d`)
- **Root Cause:** `scripts/verify-stage7.mjs` ran `git rev-parse --short HEAD` *before* `git commit` was executed, so the manifest and PDF recorded the pre-commit parent (`fa1bd182`) while the final Stage 7 commit was `f1934f1d`.
- **Resolution:** Stage 8 explicitly records `testedGitCommit` (`f1934f1d`) and `buildId` (`107_STAGE8_EVIDENCE_MANIFEST.json`) and separates the tested application commit from the subsequent documentation commit.

## 2. Cloudflare Environment Variable Discrepancy (5 vs 6)
- **Root Cause:** `upload-url/route.ts` listed the **5 required** secrets/identifiers (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN`, `CLOUDFLARE_STREAM_CUSTOMER_CODE`, `CLOUDFLARE_STREAM_SIGNING_KEY_ID`, `CLOUDFLARE_STREAM_SIGNING_KEY_PEM`), while `79_EXTERNAL_CREDENTIAL_SETUP_GUIDE.md` also listed the **1 optional** domain-lock variable (`CLOUDFLARE_ALLOWED_ORIGINS`, which defaults to `anjalkaran.in,staging.anjalkaran.in`).
- **Resolution:** Updated `79_EXTERNAL_CREDENTIAL_SETUP_GUIDE.md` to explicitly separate **5 Required + 1 Optional** variables.

## 3. Timestamp Validation vs Academic Warning Status
- Timestamp validation (`82_A_EP001_CHAPTER_TIMESTAMP_VERIFICATION.md`): `PASS — LOCAL` (`0` unmapped timestamp warnings).
- Academic publication status (`OWNER_APPROVAL_PENDING`): `PENDING OWNER APPROVAL` — strictly preserved and never suppressed.
