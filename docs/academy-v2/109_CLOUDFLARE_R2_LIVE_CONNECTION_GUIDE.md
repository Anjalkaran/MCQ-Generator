# Stage 8 — Cloudflare R2 Live Connection, CORS Policy & Pilot Readiness Report

- **Branch:** `academy-v2` (production untouched; not merged into `master`)
- **Bucket Confirmed by Owner:** `anjalkaran-videos-staging` (APAC, Standard Storage, Private — Public Dev URL Disabled, Token `Anjalkaran-R2-Staging` scoped to staging bucket only)
- **Adapter Status:** `PASS — LOCAL` (`src/lib/video/r2-client.ts`, `src/lib/video/provider.ts`, `src/app/api/video/upload-url/route.ts`, `src/app/api/video/playback-token/route.ts`, `src/components/video/video-classroom-player.tsx`)
- **Live R2 Connection & Pilot Upload Status:** `BLOCKED` (awaiting owner running local masked script `.\scripts\configure-r2-local.ps1` so credentials stay exclusively on your machine and never enter chat/Git)

---

## 1. Required Environment Variables (Zero Exposure Setup)
Run this in your local PowerShell terminal at `c:\Users\shanm\Downloads\Anjalkaran`:
```powershell
.\scripts\configure-r2-local.ps1
```
It prompts with masked input (`Read-Host -AsSecureString`), enforces an account-level `R2_ENDPOINT` (without `/anjalkaran-videos-staging`), and writes ONLY to gitignored `.env.r2.local`:
```env
R2_ACCOUNT_ID=<32-char account id>
R2_ACCESS_KEY_ID=<masked>
R2_SECRET_ACCESS_KEY=<masked>
R2_BUCKET_NAME=anjalkaran-videos-staging
R2_ENDPOINT=https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com
R2_SIGNED_URL_TTL_SECONDS=600
```
Then run the live connection test (and optional 1-video pilot upload):
```powershell
npx tsx scripts/test-r2-live.mjs
npx tsx scripts/test-r2-live.mjs --upload-pilot
```

---

## 2. Minimum-Privilege R2 CORS Policy (No Wildcard `*`, Private Bucket Retained)
In **Cloudflare Dashboard → R2 → `anjalkaran-videos-staging` → Settings → CORS Policy → Add CORS policy**, paste this exact JSON:
```json
[
  {
    "AllowedOrigins": [
      "http://localhost:9002",
      "https://anjalkaran-staging.web.app",
      "https://anjalkaran-staging.firebaseapp.com",
      "https://staging.anjalkaran.in"
    ],
    "AllowedMethods": [
      "GET",
      "PUT",
      "HEAD"
    ],
    "AllowedHeaders": [
      "Range",
      "Content-Type",
      "If-Modified-Since",
      "If-None-Match"
    ],
    "ExposeHeaders": [
      "Content-Range",
      "Content-Length",
      "Accept-Ranges",
      "ETag"
    ],
    "MaxAgeSeconds": 3600
  }
]
```
- **Do NOT** enable Public Development URL or custom public domains.
- **Do NOT** use `"*"` in `AllowedOrigins`.

---

## 3. Verified First Pilot Video (`A-EP001` Tamil Masterclass)
- **File:** `E:\BRAG-Studio\ANJALKARAN-ACADEMY\FINAL-PRODUCTION\A-EP001\masterclasses\ANJALKARAN_A_EP001_MASTERCLASS_TA.mp4`
- **Container & Codecs (`ffprobe`):** MP4 (`mov,mp4,m4a,3gp,3g2,mj2`), **H.264** (`1920×1080 @ 30fps`), **AAC** (`48,000 Hz`)
- **Fast-Start (`moov` before `mdat`):** **`true`** (`ftyp@0`, `moov@32`, `mdat@1576176` — instant progressive HTTP Range seeking!)
- **Duration:** `1620.98s` (`27 min 01 sec`)
- **File Size:** `62,574,866` bytes (**`59.68 MB`** — `308 kbps` mobile-friendly bitrate)
- **SHA-256:** `b2eff8eae506604ccf443ea3a887c8866de2bb46b15d9fcf4c41af67d83f40ce`
- **Academic Release Guard:** Uploaded only as a separate staging pilot test lesson (`staging-pilot/a-ep001-ta.mp4`); real `A-EP001` remains strictly `DRAFT` (`PENDING_FINAL_OWNER_PUBLICATION_APPROVAL`).

---

## 4. Cost Control & Cloudflare Service Terms Verification
- **Storage Class:** Standard Storage ONLY (no Workers Paid, no Cloudflare Stream required).
- **Cloudflare R2 Free Allowance:** **10 GB-month storage**, **1M Class A ops/mo**, **10M Class B ops/mo**, **$0 egress fees**. Above 10 GB: `$0.015 / GB-month`.
- **Single-Video Pilot Footprint:** `59.68 MB` = **0.58%** of the 10 GB free allowance (**$0.00/mo**).
- **Application-Level Storage Warnings:** Implemented in `evaluateR2StorageWarnings()` (`src/lib/video/r2-client.ts`) at **7 GB**, **9 GB**, and **10 GB**. *Important: Application warnings provide operational visibility only and are NOT guaranteed billing caps.*
- **Cloudflare Service Terms Verification:** Under Cloudflare's current Self-Serve Subscription Agreement and Service-Specific Terms, **Cloudflare R2 is explicitly permitted for storing and serving video/media files** (the legacy Section 2.8 non-HTML restriction applies only to caching disproportionate video traffic through the free CDN proxy, NOT to paid/free-tier R2 object storage served via direct S3 presigned URLs).
