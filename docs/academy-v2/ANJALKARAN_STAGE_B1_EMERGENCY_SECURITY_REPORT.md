# ANJALKARAN — STAGE B1 EMERGENCY SECURITY REPORT

**Branch:** `stage-b/b1-security-remediation` (from `stage-a/stabilisation` `fd39c68d`, tag `stage-b-baseline-fd39c68d`)  
**Target Production Project:** `quizwiz-be479` (`anjalkaran-new`, `us-east4`)  
**Status:** **STOPPED AT B1 EMERGENCY SECURITY RELEASE APPROVAL GATE** (No production rules deployed yet).

---

## 1. Confirmed Production Security Exposure

- **Production Firestore (`ruleset 8ca0a71a-9272-4c6a-962f-a3b147c683a2`, updated `2026-12-26T17:26:05Z`):**
  - Protects `bookInterestRequests/{mobile}` (`isAdmin()`) and `bookstoreConfig/{docId}` (`read: true`, `write: isAdmin()`).
  - **P0 Exposure:** Wildcard rules `/{col}/{docId}` and `/{col}/{docId}/{subCol}/{subDocId}` permit `allow read, write: if request.auth != null && col != 'bookInterestRequests' && col != 'bookstoreConfig';`. Any signed-in student can read or overwrite other students' `users/{uid}` (including `isPro`, `proValidUntil`), `payments`, `mcqHistory`, and `liveTestBank`.
- **Production Storage (`ruleset c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6`, updated `2026-07-17T02:51:31Z`):**
  - **P0 Exposure:** `/temp-materials/{userId}/{fileName}` allows `allow read, delete: if true;` (unauthenticated read and deletion).
  - **High Exposure:** `/study-materials/{allPaths=**}` allows `allow read: if true; allow write: if request.auth != null;` and `/{allPaths=**}` allows `allow read, write: if request.auth != null;`.
- **Staging Firestore (`anjalkaran-staging`, `ruleset a249345e-3e49-4caa-b812-dc169f3d8a9b`, updated `2026-12-26T16:29:52Z`):** Runs `firestore.rules.v2.draft` (200 lines).

## 2. Unified Candidate Rules & Compatibility Fixes

Candidate `firestore.rules` and `storage.rules` were authored by unifying `firestore.rules.v2.draft`, `storage.rules.v2.draft`, `release/book-request-prod:firestore.rules`, and production client compatibility:
1. **Legacy User Registration Compatibility:** Production `createUserProfile` (`src/lib/firestore.ts`) initializes `isPro: false` and `proValidUntil: null` on `setDoc`. Candidate `users/{userId}` `allow create` explicitly permits `isPro == false` and `proValidUntil == null` while blocking `isPro: true`, `planTier`, `examEntitlements`, `role`, `isAdmin`, `admin`, and `disabled`.
2. **Formal Exam Key Isolation:** Removed `liveTestBank` from student-readable `catalogCollection` (`allow read, write: if isAdmin();`) because formal exam papers/keys are served only via server Admin SDK.
3. **Legacy Admin Collections:** Restricted `freeClassRegistrations` and `notifications` to `isAdmin()` (confirmed Admin-only in `src/lib/firestore.ts` and `reports-management.tsx`).
4. **Null-Safe `isAdmin()`:** Added `'admin' in request.auth.token` and `'email' in request.auth.token` guards in both `firestore.rules` and `storage.rules`.
5. **Default-Deny:** Added explicit `match /{document=**} { allow read, write: if false; }` at the bottom of `firestore.rules`.

## 3. Verification Summary

- **Firebase Emulator Security Matrix (`scripts/verify-stage-b1-security-emulator.mjs`):** **41 / 41 PASS** across Auth, Firestore, and Storage emulators (`0` rule evaluation exceptions).
- **Cloud Audit Log Assessment:** Reviewed `quizwiz-be479` logs; `firebaserules.googleapis.com` admin activity is logged, while Firestore/Storage Data Access logs are not enabled by default.
