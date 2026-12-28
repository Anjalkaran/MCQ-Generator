# 23 — Firebase Security Rules Test Report

**Branch:** `academy-v2`  
**Rules Tested:** `firestore.rules.v2.draft` & `storage.rules.v2.draft`  
**Environment:** Isolated Firebase Emulator Suite (`demo-anjalkaran-staging`, Auth `:9099`, Firestore `:8080`, Storage `:9199`)  
**Test Runner:** `scripts/test-staging-security-and-payments.ts`  
**Production Impact:** None — draft rules have NOT been deployed to production.

---

## Automated Authorization Test Results (**13 / 13 PASSED**)

| # | Authorization Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| 1 | Unauthenticated user reads student profile (`users/stg-mts-pro`) | `403 DENY` | `403` | **PASS** |
| 2 | Student (`stg-mts-free`) reads own profile (`users/stg-mts-free`) | `200 ALLOW` | `200` | **PASS** |
| 3 | Student (`stg-mts-free`) reads another student profile (`users/stg-mts-pro`) | `403 DENY` | `403` | **PASS** |
| 4 | Student updates own non-entitlement field (`preferredLanguage`) | `200 ALLOW` | `200` | **PASS** |
| 5 | Student attempts self-escalation (`isPro: true`) on own profile | `403 DENY` | `403` | **PASS** |
| 6 | Student attempts reading another student's `examHistory` | `403 DENY` | `403` | **PASS** |
| 7 | Pro student reads own `examHistory` | `200 ALLOW` | `200` | **PASS** |
| 8 | Student attempts reading another student's `payments` record | `403 DENY` | `403` | **PASS** |
| 9 | Pro student reads own `payments` record | `200 ALLOW` | `200` | **PASS** |
| 10 | Student attempts forging a `payments` document directly in Firestore | `403 DENY` | `403` | **PASS** |
| 11 | Student attempts editing/publishing `lessons` catalog | `403 DENY` | `403` | **PASS** |
| 12 | Administrator (`admin@anjalkaran.com`) reads student profiles & payment ledger | `200 ALLOW` | `200` | **PASS** |
| 13 | Administrator creates/publishes structured `lessons` document | `200 ALLOW` | `200` | **PASS** |

## Pending Before Production Rules Deployment
- Run dedicated Storage Emulator upload/download ACL tests on `storage.rules.v2.draft` (owner-only `/temp-materials/{uid}/*`, admin-only writes on `/study-materials/*` and `/premium-materials/*`).
- Add explicit `academic_reviewer` custom-claim permissions in `firestore.rules.v2.draft` if reviewers are granted direct draft-review writes outside Admin SDK endpoints.
- Obtain explicit owner sign-off after staging UAT.
