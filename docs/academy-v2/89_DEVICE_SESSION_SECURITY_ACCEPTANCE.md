# Stage 7 — Two-Device Session Security Acceptance

- **Atomic Server-Side Enforcement (`src/app/api/video/playback-token/route.ts`):** **PASS (Firestore Transaction Verified)**
- **Cloud Staging Physical Multi-Device Run:** **BLOCKED (Awaiting `anjalkaran-staging`)**

## Verified Concurrent Race & Policy Results (`verify-stage7.mjs`)
- **Simultaneous 3-Device Registration Race (`Promise.all` for `race-dev-1`, `race-dev-2`, `race-dev-3`):**
  - **Allowed:** `2` (`HTTP 200`)
  - **Blocked:** `1` (`HTTP 403 DEVICE_LIMIT_EXCEEDED`)
- **Mechanism:** Wrapped `users/{uid}/devices` active count check + registration inside `db.runTransaction(...)`, preventing concurrent requests from bypassing the 2-device cap.
- **Session Revocation:** Removing an active device in `Profile -> Registered Devices` frees a slot immediately for a replacement device.
- **Honest Limitation:** The 2-device limit deters casual credential sharing but does not guarantee prevention of all account sharing or already-issued 30-minute playback tokens before TTL expiry.
