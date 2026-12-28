# Anjalkaran Academy 2.0 — Consolidated `v12` Cloud Staging Deployment Report

## 1. Deployment Metadata
- **Environment:** Private Cloud Staging (`https://anjalkaran-staging.web.app`)
- **Cloud Run Service / Revision:** `anjalkaran-staging-web` / **`anjalkaran-staging-web-00011-mw4`** (`asia-south1`, `min-instances=0`)
- **Container Image:** `asia-south1-docker.pkg.dev/anjalkaran-staging/anjalkaran-staging-repo/web:v12`
- **Cloud Build ID:** `63659e61-6d52-4fe1-ba29-2e57c08f68f0` (`SUCCESS`)
- **Firebase Hosting:** `anjalkaran-staging` (`Cache-Control: no-store, max-age=0`)
- **Production Status (`quizwiz-be479` & `master`):** **100% UNTOUCHED**

## 2. Live `v12` Verification Results (`6 / 6 PASS`)
| Check | Result | Evidence |
|---|---|---|
| Admin Simplified 6-Category Dashboard & Quick Actions | **PASS** | `Upload Video Class` & `Upload Study Material` Quick Actions visible |
| Admin `Question Bank → AI Audit & Updates` Live Phase 5A Metrics | **PASS** | Displayed `10,954` canonical, `8,510` source-verified, `635` Tier-2, `15` corrections, `80` new MCQs, `30`->`0` exceptions, `Cumulative AI Spend`, `Latest Amendment Check` |
| Admin `Question Bank → Reasoning` Tab Populated Count | **PASS** | Displayed `1,000` (zero loading/0 artifact) |
| Admin Video Classes & Study Materials Non-Regression | **PASS** | Both upload/library modules rendered cleanly |
| Student Reasoning Studio Mobile (`360×800px`) Non-Regression | **PASS** | `0px` horizontal overflow |
| Uncaught Runtime / Page Errors | **PASS** | `0` page errors |

## 3. Screenshots Captured
- `docs/academy-v2/v12-screenshots/01_admin_ai_audit_phase5a_1366px.png`
- `docs/academy-v2/v12-screenshots/02_admin_study_material_nonregression_1366px.png`
