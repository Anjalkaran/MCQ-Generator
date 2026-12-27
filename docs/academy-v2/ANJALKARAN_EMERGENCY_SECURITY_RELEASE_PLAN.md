# ANJALKARAN — EMERGENCY SECURITY RELEASE PLAN (B1)

**Scope:** **Security-rules-only release** (`firestore.rules` and `storage.rules`) to `quizwiz-be479`. Zero application code, UI, or commercial changes bundled.

## 1. Existing Ruleset Backup References
- **Production Firestore Ruleset:** `projects/quizwiz-be479/rulesets/8ca0a71a-9272-4c6a-962f-a3b147c683a2` (`2026-12-26T17:26:05Z`)
- **Production Storage Ruleset:** `projects/quizwiz-be479/rulesets/c1c6ac43-fa1a-402f-8dba-c321d5f8b5b6` (`2026-07-17T02:51:31Z`)

## 2. Exact Release Commands (Execute Only After Explicit Owner Approval)
```powershell
npx firebase deploy --only firestore:rules,storage --project quizwiz-be479
```

## 3. Post-Deployment Verification & Smoke-Test Checklist
1. Verify active rulesets via `firebaserules.googleapis.com` (`releases/cloud.firestore` and `releases/firebase.storage/quizwiz-be479.firebasestorage.app`) reflect the new ruleset IDs.
2. Verify `/book-request` public page loads (`200`) and submits cleanly via `/api/book-request`.
3. Verify `/dashboard/admin?section=book-interest` loads for authenticated Admin and returns `401` unauthenticated.
4. Verify student login, new user profile creation (`isPro: false`), dashboard load, and topic-wise MCQ practice work with zero `PERMISSION_DENIED` errors.
5. Verify `/study-materials` PDFs load for signed-in students and fail for unauthenticated requests.

## 4. Rollback & Secure Forward-Fix Policy
- **Do NOT treat restoring insecure rules (`allow read, write: if request.auth != null`) as a routine rollback.**
- If a legitimate production query hits `PERMISSION_DENIED`, apply a **narrowly scoped secure forward-fix** to the specific collection/field rule in `firestore.rules` or `storage.rules`, re-run `scripts/verify-stage-b1-security-emulator.mjs` (`41/41 PASS`), and re-deploy only `firestore:rules` / `storage`.
- Emergency fallback (only if an unresolvable outage occurs while preparing a forward-fix): `projects/quizwiz-be479/rulesets/8ca0a71a-9272-4c6a-962f-a3b147c683a2` can be temporarily re-attached via Firebase Console / `firebaserules` API while the forward-fix is validated.
