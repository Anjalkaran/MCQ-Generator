# ANJALKARAN — STAGE H3 FINAL PUBLIC LAUNCH PACKAGE

**Date:** 28 December 2026
**Candidate Branch:** `stage-h1/launch-prep`
**Current Live Pilot Revision:** `anjalkaran-new-build-2026-12-27-008` (`b47822c9`)
**Status:** **STOPPED AT STAGE H3 PUBLIC LAUNCH APPROVAL GATE**

---

## 1. Completed Prerequisites

- Production backup (`gs://quizwiz-be479-storage/firestore-backups/stage-h2-20261228`, `1.24 GB`) & isolated `41,847`-doc restoration certified.
- Additive production schema migration executed cleanly on `quizwiz-be479`: `1,593/1,593` users migrated, `101/101` Pro users preserved, `45` Book Interest requests & `12,531` MCQ history preserved, `1` `platformConfig/launchControls` seeded, `0` errors, `100%` idempotent on dry-run rerun.
- Video classroom R2 (`anjalkaran-videos-prod`, `WEUR`, `0.0696 GB / 10 GB`), distributed upload guards, pilot access enforcement, and SEO routes verified.

---

## 2. Stage H3 Public Launch Approval Gate — Required Owner Decisions

1. **Classroom Content Approval:** Confirm whether `A-EP001` and `B-MATH-EP002` (post-refinement) or syllabus MCQs alone should be publicly visible at Stage H3 launch.
2. **Public Cutover Authorization:** Explicitly authorize flipping `academyV2PublicEnabled: true` in `src/lib/cutover/pilot-gate.ts` (and merging `stage-h1/launch-prep` into `master` for `anjalkaran-new`).
3. **Commercial Activations (Separate):** Separately authorize Complete Course (`COMING_SOON` → `OPEN`), Bookstore (`COMING_SOON` → `OPEN`), GST `TaxConfig`, `/refund-policy`, CEPT/Nadhee ERP India Post shipping & COD, and bulk notifications.
