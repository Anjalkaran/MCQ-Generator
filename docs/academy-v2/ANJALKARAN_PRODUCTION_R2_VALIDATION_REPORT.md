# ANJALKARAN — PRODUCTION R2 VALIDATION REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`

---

## 1. Current Infrastructure & Validation Status

| Component | Status | Notes |
|---|---|---|
| Production bucket creation (`anjalkaran-videos-prod`) | **OWNER VERIFIED** | Cloudflare Dashboard screenshot confirms `anjalkaran-videos-prod`, `Standard` storage class, `Public access: Disabled`, `0 B` initial size. Actual region/location will be verified programmatically via `GET ?location` during validation. |
| Production API credentials (`Anjalkaran-R2-Prod`) | **PENDING VERIFICATION** | Not yet stored in `quizwiz-be479` Secret Manager (`gcloud secrets list --filter="name~R2_"` returned 0 entries). |
| Production connectivity & 9-point suite | **PENDING VALIDATION** | `npx tsx scripts/verify-prod-r2.mjs` exited `2` (`PENDING_CREDENTIALS`). |
| `r2ProdBucketReady` flag (`src/lib/cutover/pilot-gate.ts`) | **`false`** | Remains `false` until all 9 checks pass. |

---

## 2. Step-by-Step Owner Instructions (Scoped Token + Direct Secret Manager Setup)

> [!CAUTION]
> **Do NOT paste Secret Access Keys into chat.** `scripts/configure-r2-prod.ps1` stores credentials directly in `quizwiz-be479` Secret Manager via masked terminal input and cleans up any temporary plaintext `.env.r2.prod.local` file.

1. **Configure Restricted CORS on `anjalkaran-videos-prod`:**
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
2. **Create Scoped Production API Token:**
   - Go to **R2 Object Storage** → **Manage R2 API Tokens** → **Create API Token**.
   - **Token Name:** `Anjalkaran-R2-Prod`
   - **Permissions:** **Object Read & Write**
   - **Specify bucket(s):** Select **`anjalkaran-videos-prod` ONLY** (do NOT include `anjalkaran-videos-staging` and do NOT create an account-wide Admin token).
   - Copy the **Access Key ID** and **Secret Access Key** locally.
3. **Configure Cloudflare Billing Notification (Separate from GCP):**
   - Go to **Manage Account** → **Billing** → **Notifications** → add R2 usage/billing alert at `$5.00 USD/month`.
4. **Store Directly in `quizwiz-be479` Secret Manager (Masked):**
   ```powershell
   .\scripts\configure-r2-prod.ps1
   ```
5. **Run the 9-Point Production Validation (Reads Secret Manager in Memory):**
   ```powershell
   npx tsx scripts/verify-prod-r2.mjs
   ```

---

## 3. 9-Point Production Verification Matrix (`scripts/verify-prod-r2.mjs`)

| # | Check | Status |
|---|---|---|
| 0 | Actual bucket location (`GET ?location`) | `PENDING_VALIDATION` |
| 1 | Upload temporary test object (`PUT`) | `PENDING_VALIDATION` |
| 2 | Download temporary test object (`GET`) | `PENDING_VALIDATION` |
| 3 | Delete temporary test object (`DELETE`) | `PENDING_VALIDATION` |
| 4 | Cross-bucket isolation (`anjalkaran-videos-staging` returns `403`) | `PENDING_VALIDATION` |
| 5 | Private object access (unsigned `GET` returns `401`/`403`) | `PENDING_VALIDATION` |
| 6 | Signed URL generation & 2s expiry verification | `PENDING_VALIDATION` |
| 7 | Restricted CORS (`https://anjalkaran.in` only) | `PENDING_VALIDATION` |
| 8 | Secret Manager access (`quizwiz-be479` `R2_*` secrets) | `PENDING_VALIDATION` |
| 9 | Credential redaction in logs & JSON evidence | `PENDING_VALIDATION` |
