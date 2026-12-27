# ANJALKARAN — INTERNAL PILOT DEPLOYMENT REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Release Commit:** `e526382a650add0487b6158af455f4acde436caf`
**Project / Backend:** `quizwiz-be479` / `anjalkaran-new` (`us-east4`)

---

## 1. Deployment & Rollback Identifiers

| Item | Value |
|---|---|
| Previous Production Revision (Rollback Target) | `anjalkaran-new-build-2026-12-27-004` (`2026-12-27T13:56:12.040560Z`, `hotfix/book-interest-mobile` `36725aa3`) |
| New Internal Pilot Revision | `anjalkaran-new-build-2026-12-27-006` (`2026-12-27T15:45:18.966687Z`, `STATUS: True`) |
| Approved Pilot Account | `shanmugasundaram.tsm@gmail.com` (`uid: VFsotf3ZHah9hpat1tIbODFGe9b2`, `emailVerified: true`) |
| `academyV2PublicEnabled` | `false` |
| `r2ProdBucketReady` | `true` |
| Commercial Activation Flags | **ALL DISABLED** |

**Executable Rollback Command:**
```powershell
gcloud run services update-traffic anjalkaran-new --to-revisions=anjalkaran-new-build-2026-12-27-004=100 --region=us-east4 --project=quizwiz-be479
```

---

## 2. Live Post-Deployment HTTP Verification

| Endpoint | Expected | Observed |
|---|---|---|
| `https://anjalkaran.in/` | `200` | **HTTP 200** (`44,886 bytes`) |
| `https://anjalkaran.in/book-request` | `200` | **HTTP 200** (`20,948 bytes`) |
| `https://anjalkaran.in/robots.txt` | `200` | **HTTP 200** (`264 bytes`) |
| `https://anjalkaran.in/sitemap.xml` | `200` | **HTTP 200** (`1,205 bytes`) |
| `https://anjalkaran.in/api/cutover/pilot-status` (unauth) | `401` | **HTTP 401** (fail-closed) |
| `https://anjalkaran.in/api/video/playback-token` (unauth POST) | `401` | **HTTP 401** (fail-closed) |
