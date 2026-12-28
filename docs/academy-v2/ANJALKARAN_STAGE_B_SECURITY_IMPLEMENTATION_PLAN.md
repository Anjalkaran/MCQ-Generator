# ANJALKARAN — STAGE B SECURITY IMPLEMENTATION PLAN

## 1. Confirmed Deployed Rule Findings (Inspected 2026-12-27 via `firebaserules.googleapis.com`)

1. **Production (`quizwiz-be479`) — P0 CRITICAL EXPOSURE CONFIRMED:**
   - **Firestore (`ruleset 8ca0a71a-9272-4c6a-962f-a3b147c683a2`, updated `2026-12-26T17:26:05Z`):**
     - `bookInterestRequests/{mobile}` is protected (`isAdmin()`).
     - `bookstoreConfig/{docId}` is public read / `isAdmin()` write.
     - **Vulnerability:** All other collections (`/{col}/{docId}` and `/{col}/{docId}/{subCol}/{subDocId}`) still use `allow read, write: if request.auth != null && col != 'bookInterestRequests' && col != 'bookstoreConfig';`. Any authenticated student can read/write other students' `users/{uid}` (including `isPro`, `proValidUntil`), `payments`, `mcqHistory`, and `liveTestBank`.
   - **Firebase Storage (`ruleset c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6`, updated `2026-07-17T02:51:31Z`):**
     - `/temp-materials/{userId}/{fileName}` allows `allow read, delete: if true;` (unauthenticated read/delete).
     - `/study-materials/{allPaths=**}` allows `allow read: if true; allow write: if request.auth != null;`.
     - `/{allPaths=**}` allows `allow read, write: if request.auth != null;`.
2. **Staging (`anjalkaran-staging`):**
   - **Firestore (`ruleset a249345e-3e49-4caa-b812-dc169f3d8a9b`, updated `2026-12-26T16:29:52Z`):** Already running `firestore.rules.v2.draft` (200 lines) with `isOwner()` / `isAdmin()` / server-only payment & audit protections.

## 2. Stage B Remediation & Unification Plan

1. **Unify `firestore.rules`:** Merge `bookInterestRequests` (`isAdmin()`), `bookstoreConfig` (`read: true`, `write: isAdmin()`), `bookOrders`, `bookStockReservations`, `bookstoreBooks`, `examCycles`, `platformConfig/launchControls`, `leaderboardSummaries`, `syllabusAvailability`, and `users/{uid}.examEntitlements` protections into `firestore.rules.v2.draft` and promote to `firestore.rules`.
2. **Promote `storage.rules`:** Promote `storage.rules.v2.draft` (authenticated read for `study-materials`, `isAdmin()` write, owner/admin only for `temp-materials`, `isAdmin()` for `premium-materials` and default).
3. **Emulator & Staging Verification:** Run Firebase Emulator security rule tests covering student cross-account `users/{otherUid}` read/write denial, `isPro`/`examEntitlements` client tamper denial, `payments`/`bookOrders` write denial, `bookInterestRequests` non-admin denial, and `liveTestBank` formal exam isolation.
4. **Owner Approval & Emergency Production Remediation:** Present unified `firestore.rules` + `storage.rules` for explicit owner approval to deploy to `quizwiz-be479` immediately in Stage B (even prior to full Academy 2.0 cutover, after verifying zero breakage on legacy client queries).
