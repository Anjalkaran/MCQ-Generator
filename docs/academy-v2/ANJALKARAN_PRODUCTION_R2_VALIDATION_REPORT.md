# ANJALKARAN — PRODUCTION R2 VALIDATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Status:** `BLOCKED_BY_EXTERNAL_CREDENTIAL` (`r2ProdBucketReady: false`)

---

## 1. Current Verification State

- **Unit Tests (`scripts/test-r2-unit.ts`):** **PASS** (endpoint guard, SigV4 presigning, `7/9/10 GB` storage warnings).
- **Production Live Validation (`scripts/verify-prod-r2.mjs`):** Exits `2` (`BLOCKED_BY_EXTERNAL_CREDENTIAL`) because `anjalkaran-videos-prod` and its scoped production token have not yet been created in Cloudflare Dashboard.
- **`r2ProdBucketReady` Flag (`src/lib/cutover/pilot-gate.ts`):** Kept `false` until all 9 production R2 checks pass.

---

## 2. Step-by-Step Owner Instructions (Cloudflare Dashboard + Local Secret Setup)

> [!CAUTION]
> **Do NOT paste Secret Access Keys into chat.** Use only the local masked PowerShell script below.

1. **Create Production Bucket in Cloudflare Dashboard:**
   - Open Cloudflare Dashboard → **R2 Object Storage** → **Create bucket**.
   - **Bucket Name:** `anjalkaran-videos-prod`
   - **Location:** Asia-Pacific (APAC)
   - **Storage Class:** `Standard`
   - **Public Development URL:** Keep **Disabled** (private bucket only).
2. **Configure Restricted CORS on `anjalkaran-videos-prod`:**
   - Open `anjalkaran-videos-prod` → **Settings** → **CORS Policy** → **Add CORS policy**:
   ```json
   [
     {
       "AllowedOrigins": ["https://anjalkaran.in"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["Content-Type", "Range", "If-Range"],
       "ExposeHeaders": ["Content-Range", "Content-Length", "Accept-Ranges", "ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
3. **Create Scoped Production API Token:**
   - Go to **R2 Object Storage** → **Manage R2 API Tokens** → **Create API Token**.
   - **Token Name:** `Anjalkaran-R2-Prod`
   - **Permissions:** **Object Read & Write**
   - **Specify bucket(s):** Select **`anjalkaran-videos-prod` ONLY** (do NOT include `anjalkaran-videos-staging` and do NOT create an account-wide Admin Read & Write token).
   - Copy the **Access Key ID** and **Secret Access Key** locally.
4. **Configure Cloudflare Billing Notification (Separate from GCP):**
   - Go to **Manage Account** → **Billing** → **Notifications** → add R2 usage/billing alert at `$5.00 USD/month`.
5. **Save Locally & Sync to `quizwiz-be479` Secret Manager (Masked):**
   - Run in your local PowerShell terminal:
     ```powershell
     .\scripts\configure-r2-prod.ps1
     ```
   - Answer `y` when prompted to upload the 6 secrets (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `R2_SIGNED_URL_TTL_SECONDS`) into `quizwiz-be479` Secret Manager.
6. **Run the 9-Point Production Verification:**
   ```powershell
   npx tsx scripts/verify-prod-r2.mjs
   ```

---

## 3. 9-Point Production Verification Matrix (`scripts/verify-prod-r2.mjs`)

| # | Check | Status |
|---|---|---|
| 1 | Upload permissions (`PUT`) | `PENDING_OWNER_BUCKET` |
| 2 | Download permissions (`GET`) | `PENDING_OWNER_BUCKET` |
| 3 | Object deletion permissions (`DELETE`) | `PENDING_OWNER_BUCKET` |
| 4 | Cross-bucket isolation (`anjalkaran-videos-staging` returns `403`) | `PENDING_OWNER_BUCKET` |
| 5 | Private object access (unsigned `GET` returns `401`/`403`) | `PENDING_OWNER_BUCKET` |
| 6 | Signed URL generation & 2s expiry verification | `PENDING_OWNER_BUCKET` |
| 7 | Restricted CORS (`https://anjalkaran.in` only) | `PENDING_OWNER_BUCKET` |
| 8 | Secret Manager access (`quizwiz-be479` `R2_*` secrets) | `PENDING_OWNER_BUCKET` |
| 9 | Credential redaction in logs & JSON evidence | `PENDING_OWNER_BUCKET` |
