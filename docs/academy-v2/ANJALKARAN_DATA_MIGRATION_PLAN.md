# ANJALKARAN — DATA MIGRATION PLAN (C5)

**Script:** `scripts/migrate-prod-to-academy-v2.ts`  
**Safety Controls:**
1. Requires explicit `--project <id>`.
2. Runs in `--dry-run` mode by default (`0` writes).
3. Requires `--execute --confirm-execute` to perform writes.
4. Blocks `quizwiz-be479` writes unless `--allow-prod-migration` is explicitly passed.
5. Idempotent: checks `academySchemaVersion === '2026.12.v1'` and supports `--checkpoint <path>` resume.
6. Additive only: never modifies `uid`, `isPro`, `proValidUntil`, `subscribedCategory`, `examEntitlements`, `payments`, `mcqHistory`, or `bookInterestRequests`.
7. Seeds `platformConfig/launchControls` with `merge: true` only if absent (keeping Complete Course and Printed Book Sales `COMING_SOON`).
