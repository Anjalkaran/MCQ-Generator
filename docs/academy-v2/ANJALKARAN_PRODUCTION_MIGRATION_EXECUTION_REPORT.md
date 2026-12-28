# ANJALKARAN — PRODUCTION MIGRATION EXECUTION REPORT (STAGE H2.3)

**Date:** 28 December 2026
**Project:** `quizwiz-be479` (`nam5`, `(default)`)
**Branch:** `stage-h1/launch-prep`
**Pre-Migration Commit:** `4bd681e021cbff08381d421522d6e089c5a12071`
**Certified Backup:** `gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228` (`1.24 GB`, `41,847/41,847` docs certified)
**Status:** **COMPLETED WITH ZERO ERRORS — STOPPED AT STAGE H3 PUBLIC LAUNCH APPROVAL GATE**

---

## 1. Execution Summary

- **Start / End (UTC):** `2026-12-28T16:14:55.155Z` → `2026-12-28T16:34:23.871Z` (`19m 33s`)
- **Users Scanned:** `1,593`
- **Users Migrated (Additive `{ merge: true }`):** `1,593` (`academySchemaVersion: "2026.12.v1"`, `migratedAt`)
- **Config Docs Seeded:** `1` (`platformConfig/launchControls` with `testBatch: OPEN`, `bookInterest: OPEN`, `completeCourse: COMING_SOON`, `bookSales: COMING_SOON`)
- **Failed Operations (`errors`):** `0` (`[]`)
- **Checkpoint Saved:** `scratch/prod-migration-checkpoint.json`

---

## 2. Preserved Restrictions

- `academyV2PublicEnabled` remains `false`, `pilotAllowlistEmails` remains `['shanmugasundaram.tsm@gmail.com']`, `master` branch untouched, and all commercial services remain **INACTIVE**.
