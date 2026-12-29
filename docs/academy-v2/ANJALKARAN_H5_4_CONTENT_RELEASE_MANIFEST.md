# ANJALKARAN — STAGE H5.4 CONTENT RELEASE MANIFEST (STAGING-TO-PROD CANDIDATE)

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`
**Target Production Project:** `quizwiz-be479` (NO PRODUCTION WRITES EXECUTED)

---

## 1. Release Scope Summary

| Content Stream | Count | Status | Release Disposition |
|---|---:|---|---|
| Clean Verified Staging Translations (`ta` + `hi`) | **1,316** | `VERIFIED_STAGING_READY` | Additive merge candidate (`808` TA + `508` HI) |
| Script-Purity Quarantined Translations | **6** | `NEEDS_RETRANSLATION_SCRIPT_PURITY` | Excluded from production manifest (`5` TA + `1` HI) |
| Remaining Priority/Shared Queue | **10,032** | `PENDING_PROVIDER_QUOTA` | `329` retryable + `9,703` pending (`STAGE_CAP` `$1.678220` remaining) |
| Legacy Practice Eligible Non-IP Items | **95** | `ELIGIBLE_MANIFEST_PREPARED` | `57` `topicMCQs` + `27` `questionBank` + `11` `syllabusMCQs` |
| Legacy Practice Invalid / IP-Only | **6** | `EXCLUDED` | `5` missing answer/invalid + `1` IP-only (`CCS Conduct Rules`) |
| Legacy `liveTestBank` | **1,455** | `DEFERRED_FORMAL_EXAM` | Excluded from public practice migration |

---

## 2. Additive Migration & Rollback Safeguards

1. **Additive Only:** Staging-to-production translation sync will add/update only `ta`/`hi` language fields on matched canonical IDs without deleting or overwriting English questions, answers, student profiles, or quiz history.
2. **Pre-Migration Backup:** Mandatory Firestore export/snapshot before any future authorized write.
3. **Targeted Rollback:** Per-document field-level revert manifest restoring prior `ta`/`hi` fields (or `null` if newly added) for the `1,316` migrated keys.
