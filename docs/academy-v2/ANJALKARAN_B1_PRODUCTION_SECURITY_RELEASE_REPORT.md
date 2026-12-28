# ANJALKARAN — B1 PRODUCTION SECURITY RELEASE REPORT

**Project:** `quizwiz-be479` (Production)  
**Deployment Window:** `2026-12-27T16:00:32+05:30` → `2026-12-27T16:00:54+05:30`  
**Command Executed:** `npx firebase deploy --only firestore:rules,storage --project quizwiz-be479`  
**Candidate Branch / Commit:** `stage-b/b1-security-remediation` (`e1d88e2f571a2ac9cc20236ce711932de0e3987c`)

---

## 1. Previous vs Newly Deployed Rulesets (Verified via `firebaserules.googleapis.com`)

| Resource | Previous Ruleset ID | New Ruleset ID | Deployed Timestamp (UTC) | SHA-256 |
|---|---|---|---|---|
| `cloud.firestore` | `8ca0a71a-9272-4c6a-962f-a3b147c683a2` (`2026-12-26T17:26:05Z`) | `7a272bd7-6d19-477c-8d64-fc6a217f1ce8` | `2026-12-27T10:30:53.373718Z` | `CE3247C2CD89A3667E28D7F93BB62518D6CEE36645AA976E75DEF19F16DF1E38` |
| `firebase.storage` | `c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6` (`2026-07-17T02:51:31Z`) | `d42d5055-0ac2-4644-b54e-751ce16fe9cb` | `2026-12-27T10:30:52.954083Z` | `0011B12F7A95C66ED3B553078B8101440359FEF1D1B93849C04A5843546B85A0` |

## 2. Pre-Deployment & Emulator Verification
- **Emulator Security Matrix:** `41 / 41 PASS` (`scripts/verify-stage-b1-security-emulator.mjs`).
- **Pre-Deployment Compatibility Checks:**
  - Verified `createUserProfile` (`isPro: false`, `proValidUntil: null`) compatibility.
  - Verified `/study-materials/**` requires `request.auth != null` for reads and `isAdmin()` for writes; noted that legacy Firebase `getDownloadURL` tokens stored in Firestore bypass Storage rules by design (resolved for paid content in Academy 2.0 via `/api/study-material/access-url` + `/premium-materials/**` + Cloudflare R2).
  - Verified `/temp-materials/{userId}/{fileName}` restricts read/write/delete to `request.auth.uid == userId || isAdmin()`.
  - Verified `notifications` and `freeClassRegistrations` are Admin-only in production client code.
  - Verified `liveTestBank` is Admin-only.

## 3. Production Smoke-Test Results
- `https://anjalkaran.in/` → `200`
- `https://anjalkaran.in/book-request` → `200`
- `https://anjalkaran.in/api/book-request` → `200`
- `https://anjalkaran.in/auth/login` → `200`
- `https://anjalkaran.in/dashboard/upgrade` → `200`
- Unauthenticated `GET /api/bookstore/admin/interest` → `401`
- Unauthenticated Firestore REST `users` → `403`
- Unauthenticated Firestore REST `bookInterestRequests` → `403`
- Unauthenticated Storage REST `temp-materials/probe/test.txt` → `403`

## 4. Remaining Risks & Forward-Fix Policy
- Legacy `firebasestorage.googleapis.com` URLs with embedded `?alt=media&token=` remain readable to anyone holding the token; Academy 2.0 migrates paid PDFs to `/api/study-material/access-url` + R2.
- No forward-fixes were required during deployment.
