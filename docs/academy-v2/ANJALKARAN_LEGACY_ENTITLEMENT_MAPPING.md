# ANJALKARAN — LEGACY ENTITLEMENT MAPPING (C4/C5)

| Legacy `users/{uid}` State | Academy 2.0 Resolution (`src/lib/subscriptions/entitlements.ts`) | Migration Action |
|---|---|---|
| `isPro: false` (or absent), `proValidUntil: null` | Free student (`tier: 'FREE'`). Access to free quizzes, `/book-request`, public `/bookstore`. | **No entitlement overwrite**; additive `academySchemaVersion` only. |
| `isPro: true`, `proValidUntil` in future, `subscribedCategory` set | Preserved as `LEGACY` Pro for `subscribedCategory` (and existing benefits) until `proValidUntil`. | **Never overwritten**; `isPro` & `proValidUntil` preserved intact. |
| `isPro: true` / `false`, `proValidUntil` in past | Treated as expired (`EXPIRED`); denied premium videos & paid materials. | **Preserved** for audit history. |
| `examEntitlements.{EXAM}` (`TEST_BATCH` / `COMPLETE`) | Enforced per-exam (`MTS`, `POSTMAN`, `PA`); `TEST_BATCH` blocks video & premium PDFs. | **Preserved**; `runAdditiveMigration` never overwrites `examEntitlements`. |
| `ADMIN_EMAILS` or `customClaims.admin === true` | Full Admin access (`isAdmin()`). | **Preserved**; never modified by migration. |
