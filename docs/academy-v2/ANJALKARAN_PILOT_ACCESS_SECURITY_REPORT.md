# ANJALKARAN — PILOT ACCESS SECURITY REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Test Suite:** `npx tsx scripts/verify-pilot-access-security.ts` (**11/11 PASS**)

---

## 1. Server-Side Enforcement Architecture

- **Verified Identity:** `verifyPilotAccessFromRequest` (`src/lib/cutover/pilot-gate-server.ts`) requires `Authorization: Bearer <idToken>` and validates it with `getFirebaseAuth().verifyIdToken(token, true)` (with revocation checking enabled).
- **Fail-Closed Defaults:** `DEFAULT_CUTOVER_FLAGS` sets `academyV2PublicEnabled: false` and `pilotAllowlistEmails: []`. Any missing/error state in `appConfig/cutoverFlags` fails closed.
- **No Spoofing / No Privilege Escalation:**
  - `/api/video/playback-token` rejects any request where `body.userId !== decoded.uid` (`403 SPOOFED_IDENTITY_DENIED`) and derives `userId` strictly from the verified token.
  - Pilot allowlist membership never grants admin privileges (`ADMIN_EMAILS` remains separate) and never bypasses `resolveExamEntitlement` / `hasExamVideoAccess` course entitlement checks.
  - `/dashboard/video-classes` verifies `/api/cutover/pilot-status` before querying Firestore `lessons`.

---

## 2. Mandatory Pilot Security Test Matrix (`11/11 PASS`)

| # | Scenario | Expected | Observed |
|---|---|---|---|
| 0 | Default flags fail-closed | Denied | **PASS** (`00_default_flags_fail_closed`) |
| 1 | Unauthenticated visitor | Denied (`401`) | **PASS** (`01_unauthenticated_visitor_denied`) |
| 2 | Authenticated non-pilot student | Denied (`403`) | **PASS** (`02_authenticated_non_pilot_student_denied`) |
| 3 | Non-pilot student with existing subscription | Denied unpublished Academy 2.0 | **PASS** (`03_non_pilot_subscribed_student_denied_academy_v2`) |
| 4 | Approved pilot student with entitlement | Allowed | **PASS** (`04_approved_pilot_with_entitlement_allowed`) |
| 5 | Approved pilot student without entitlement | Denied premium content | **PASS** (`05_approved_pilot_without_entitlement_denied_premium`) |
| 6 | Spoofed client email / UID | Denied | **PASS** (`06_spoofed_client_email_or_uid_denied`) |
| 7 | Expired or invalid authentication token | Denied (`401`) | **PASS** (`07_expired_or_invalid_token_fail_closed`) |
| 8 | Direct API request bypassing frontend | Denied | **PASS** (`08_direct_api_bypass_denied_without_pilot_and_token`) |
| 9 | Pilot account admin isolation | No admin elevation | **PASS** (`09_pilot_account_no_admin_elevation`) |
| 10 | Removed pilot account | Access revoked | **PASS** (`10_removed_pilot_account_revoked`) |
