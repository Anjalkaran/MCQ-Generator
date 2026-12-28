# ANJALKARAN — H4 PRODUCTION DEPLOYMENT REPORT

**Date:** 28 December 2026
**Project / Backend:** `quizwiz-be479` / `anjalkaran-new` (`us-east4`)

---

## 1. Deployment Timeline & Identifiers

1. **Rollback Tag Created:** `prod-pre-h4-20261228` at `308a9ffcbd3c858cc77e77d8e253015ee08735c8`.
2. **Stage 1 Merge (`academyV2PublicEnabled: false`):** Merged `stage-h1/launch-prep` (`97160953`) into `master` -> commit `d72d97ec4a7b95036922c774487ff5ee9da11306`; deployed as `anjalkaran-new-build-2026-12-28-002` (`2026-12-28T17:45:37.510300Z`); smoke test **PASS**.
3. **Stage 2 Public MCQ Activation (`academyV2PublicEnabled: true`):** Updated `src/lib/cutover/pilot-gate.ts` on `master` -> commit **`296b4066f29618613892b1a69bda743acf65a6fc`**; deployed as **`anjalkaran-new-build-2026-12-28-003`** (`2026-12-28T17:55:55.986035Z`, `STATUS: True`).
4. **Preserved Restrictions:** `pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com']`, `A-EP001` & `B-MATH-EP002` restricted (`isInternalPilot: true`), `completeCourse: COMING_SOON`, `bookSales: COMING_SOON`.
