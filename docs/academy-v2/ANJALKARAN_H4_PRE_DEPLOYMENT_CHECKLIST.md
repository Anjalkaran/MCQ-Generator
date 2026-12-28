# ANJALKARAN — H4 PRE-DEPLOYMENT CHECKLIST

**Date:** 28 December 2026
**Pre-H4 `master` SHA:** `308a9ffcbd3c858cc77e77d8e253015ee08735c8` (tagged `prod-pre-h4-20261228`)
**Pre-H4 Live Revision:** `anjalkaran-new-build-2026-12-27-008`

| # | Mandatory H4.2 Check | Result |
|---|---|---|
| 1 | Ordinary non-pilot Google Sign-In (`subasrishanmugasundaram@gmail.com`) | **PASS** (Normal Chrome + Auth/Firestore verified) |
| 2 | Certified GCS Backup (`gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228`) | **VERIFIED INTACT** |
| 3 | No destructive or repeat schema migration | **VERIFIED** (`academySchemaVersion: 2026.12.v1` already migrated) |
| 4 | Pre-activation smoke test (`academyV2PublicEnabled: false`, rev `002`, commit `d72d97ec`) | **PASS** (`/` `200`, `/book-request` `200`, `/api/launch-controls` `200`, `/api/cutover/pilot-status` `401`) |
| 5 | `12/12` Pilot/Public Security Matrix & `tsc --noEmit` (`0`) | **PASS** |
