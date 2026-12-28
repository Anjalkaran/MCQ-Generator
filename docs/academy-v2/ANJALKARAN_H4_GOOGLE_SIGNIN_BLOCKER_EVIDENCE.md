# ANJALKARAN — H4.1 GOOGLE SIGN-IN AUTOMATION BLOCKER EVIDENCE

**Date:** 28 December 2026
**Production URL:** `https://anjalkaran.in/auth/login`
**Status:** `AWAITING_OWNER_NORMAL_BROWSER_SIGNIN`

---

## 1. Observed Playwright Browser Rejection

- **Tool:** `scripts/verify-h4-ordinary-google-signin.mjs` (Playwright `chromium.launch({ channel: 'msedge', headless: false })`).
- **Owner-Reported Error:** `"Couldn't sign you in. This browser or app may not be secure."`
- **Root Cause:** Playwright launches Chromium/Edge with automation flags (`--enable-automation` / `navigator.webdriver = true`). Google OAuth blocks sign-in inside automation-controlled browsers by design.
- **Security Compliance:** Per H4.1 security restrictions, no stealth plugins, fingerprint spoofing, cookie extraction, or OAuth bypasses are used. Automated Edge authentication (`task-6589`) has been stopped.

---

## 2. Firebase Authentication Configuration Check (`src/lib/firebase.ts`)

- Verified `src/lib/firebase.ts` uses standard Firebase Web SDK (`getAuth(app)` with `authDomain` for `quizwiz-be479`), requiring no OAuth configuration changes unless normal non-automated browser login also fails.

---

## 3. Owner-Assisted Manual Normal Browser UAT Instructions

1. Open a **normal, non-automated** Chrome or Edge window (Incognito / InPrivate recommended so your pilot/admin session stays untouched).
2. Navigate to **https://anjalkaran.in/auth/login** and sign in with Google using a **separate ordinary non-pilot student account**.
3. Verify and reply with:
   - Confirmation (and/or sanitized screenshot) that Google Sign-In succeeded and `/dashboard` loaded.
   - The ordinary student account email (so I can verify server-side in `quizwiz-be479` Auth & Firestore that it is an ordinary non-pilot student without `admin` privileges, and verify existing quiz/entitlement access).
   - Confirmation that `/dashboard/admin` is denied and `/dashboard/video-classes?video=pilot-a-ep001` / `pilot-b-math-ep002` are denied.
