# ANJALKARAN — STAGE H6.1B PROGRESS API SECURITY AUDIT

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional` (`abba7cc7`)
**Files Audited & Hardened:** `src/app/api/video/progress/route.ts`, `src/lib/video/progress-guards.ts`, `scripts/verify-progress-api-security.ts`

---

## 1. Security Controls Verified in `/api/video/progress`

| Control | Implementation | Verification |
|---|---|---|
| Firebase ID Token & Identity | `verifyPilotAccessFromRequest(req)` derives `auth.uid` solely from verified token | **PASS** |
| Client UID Spoofing Protection | Rejects `body.userId && body.userId !== auth.uid` with `403 SPOOFED_IDENTITY_DENIED` | **PASS** |
| Lesson Existence Validation | Checks `db.collection('lessons').doc(lessonId).get()` -> `404 LESSON_NOT_FOUND` | **PASS** |
| Internal Pilot Isolation | Enforces `isInternalPilot` / `pilotOnly` allowlist -> `403 PILOT_CONTENT_RESTRICTED` | **PASS** (`05`) |
| Entitlement & Publication Check | Blocks unpublished lessons (`403`) and checks `resolveExamEntitlement(userData, ex).hasVideoAccess` (`403 ENTITLEMENT_REQUIRED`) | **PASS** (`05`) |
| Input Type & Duration Bounds | Sanitizes `lessonId` (`/^[a-zA-Z0-9_-]+$/`), rejects `seconds < 0` or `> 14400` (`400`), clamps to `maxDuration + 60` | **PASS** (`01`) |
| Server-Side Write Throttling | `checkProgressWriteRateLimit` (`30` writes / `60s` per user+IP -> `429` + `Retry-After`) | **PASS** (`02`) |
| Stale Conflict & Idempotent Completion | Firestore transaction + `mergeProgressState`: ignores older `clientUpdatedAtMs` and preserves `completed: true` (`100%`) | **PASS** (`03`, `04`) |
| Cross-Account Isolation | All reads/writes scoped to `users/{auth.uid}/videoProgress/{lessonId}` via Admin SDK | **PASS** |

- **Automated Suite:** `npx tsx scripts/verify-progress-api-security.ts` -> **5 / 5 PASS**.
