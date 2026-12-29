# ANJALKARAN — STAGE H6.1B STAGING AUTHENTICATION PARITY REPORT

**Date:** 29 December 2026 (IST)
**Staging Project:** `anjalkaran-staging` (`1067637671042`)
**Production Project (Read-Only Comparison):** `quizwiz-be479` (`750766638065`) — **UNMODIFIED**

---

## 1. Root Cause of `auth/operation-not-allowed`

- **Staging (`anjalkaran-staging`):** `identitytoolkit` `defaultSupportedIdpConfigs` returned **`idps: []`** — the **Google Sign-In provider (`google.com`) has never been enabled/provisioned** in `anjalkaran-staging`.
- **Production (`quizwiz-be479`):** `google.com` is enabled (`enabled: true`, `clientId: 750766638065-1pish...`).
- **Why CLI Cannot Auto-Provision:** Calling `POST .../defaultSupportedIdpConfigs?idpId=google.com` without an existing OAuth 2.0 Web Client returns `400 INVALID_CONFIG: client_id cannot be empty`, and IAP OAuth Admin APIs are deprecated/disabled. Enabling **Google** in the Firebase Console (`anjalkaran-staging` -> Authentication -> Sign-in method -> Google -> Enable -> Save) auto-provisions an isolated staging OAuth 2.0 Web Client and consent screen.

---

## 2. Sanitized Staging vs Production Auth Parity Comparison

| Dimension | `anjalkaran-staging` (Staging) | `quizwiz-be479` (Production) | Parity Status |
|---|---|---|---|
| **Firebase Project & App** | `anjalkaran-staging` (`1:1067637671042:web:dcb15fd75f397fe3baa09b`) | `quizwiz-be479` (`1:750766638065:web:f3bdcc38ca89a7e9e53a50`) | Isolated |
| **Token Issuer / Audience** | `https://securetoken.google.com/anjalkaran-staging` / `anjalkaran-staging` | `https://securetoken.google.com/quizwiz-be479` / `quizwiz-be479` | Isolated |
| **Email/Password Provider** | `enabled: true, passwordRequired: true` | `enabled: true, passwordRequired: true` | **PARITY PASS** |
| **Google Provider (`google.com`)** | **`idps: []` (NOT ENABLED)** | `enabled: true` (`750766638065-1pish...`) | **DEFICIENCY (Owner Console Enable Required)** |
| **Authorized Domains** | `anjalkaran-staging.firebaseapp.com`, `anjalkaran-staging.web.app`, `anjalkaran-staging-web-2l6vch6uza-el.a.run.app`, `anjalkaran-staging-web-1067637671042.asia-south1.run.app` | `localhost`, `quizwiz-be479.firebaseapp.com`, `quizwiz-be479.web.app`, `anjalkaran.in`, `anjalkaran-new--quizwiz-be479.us-east4.hosted.app` | **PARITY PASS** |
| **Staging Basic Auth Gate** | `STAGING_BASIC_AUTH_PASS` rotated to version `2` (Secret Manager) | Public production (no Basic Auth) | **ROTATED & PROTECTED** |
| **Admin & Pilot Isolation** | `ADMIN_EMAILS` + `pilotAllowlistEmails` + Bearer middleware bypass | `ADMIN_EMAILS` + `pilotAllowlistEmails` | **PARITY PASS** |
