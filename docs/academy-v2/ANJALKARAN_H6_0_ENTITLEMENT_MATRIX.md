# ANJALKARAN — STAGE H6.0 ENTITLEMENT MATRIX

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-readiness`
**Source:** `src/lib/subscriptions/entitlements.ts` (`resolveExamEntitlement`)

---

## 1. Verified Entitlement Matrix (For Owner Review)

| Tier / Plan | `hasMcqAndTestAccess` | `hasPremiumPdfAccess` | `hasVideoAccess` | Internal Pilot (`A-EP001`, `B-MATH-EP002`) | Notes |
|---|---|---|---|---|---|
| Free Student | Free preview only | No | `accessTier: 'free'` only | **Denied (`403`)** | Verified `12/12 PASS` |
| Legacy Pro (`isPro: true`, `planTier: 'pro'`) | **Yes** (exam-covered) | **Yes** | **No** (`false`) | **Denied (`403`)** | Preserves existing Pro rights without auto-granting Complete Course videos |
| Legacy Premium (`planTier: 'premium'`) | **Yes** | **Yes** | **Yes** | **Denied (`403`)** (unless allowlisted) | Draft/legacy premium tier |
| Test Batch (`courseType: 'test'`) | **Yes** (90 days) | **No** | **No** | **Denied (`403`)** | Test Batch isolation preserved |
| Complete Course (`courseType: 'complete'`) | **Yes** (exam cycle) | **Yes** | **Yes** | **Denied (`403`)** (unless allowlisted) | Commercial launch held `COMING_SOON` |
| Pilot Allowlist (`pilotAllowlistEmails`) / Admin | Per tier / Full | Per tier / Full | **Yes** (allowlisted pilot) | **Allowed** | `shanmugasundaram.tsm@gmail.com` + `ADMIN_EMAILS` |

- **Commercial Isolation:** Complete Course, Bookstore, GST invoicing, shipping/COD, and public classroom access remain **INACTIVE**.
