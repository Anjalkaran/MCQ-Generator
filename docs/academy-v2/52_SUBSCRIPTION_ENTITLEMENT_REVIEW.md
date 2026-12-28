# Stage 5 — Subscription Entitlement & Device Management Review

- **Core Implementation:** `getMembershipSummary()` & `formatReadableDate()` in `src/lib/utils.ts`
- **Updated Surfaces:** `dashboard/page.tsx`, `dashboard/upgrade/page.tsx`, `dashboard/profile/page.tsx`, `components/dashboard/app-sidebar.tsx`, `components/video/video-classroom-player.tsx`

## 1. Corrected Membership Terminology & Entitlements
| Account State | Displayed Label | Test Series & MCQs | Protected Premium Videos | Dashboard / Restricted CTA |
|---|---|---|---|---|
| Never subscribed | **Free Account** | Free samples only | Locked (Free demos allowed) | `Upgrade` / `View Plans & Upgrade` |
| Active ₹99 / ₹199 Pro | **Pro — Test Series** | **Included** (existing benefits preserved) | Explicitly excluded (`Not included in Pro — Test Series`) | Active until `dd MMM yyyy` |
| Active Premium (Draft/Staging) | **Premium — Video + Test Series** | **Included** | **Included** | Active until `dd MMM yyyy` |
| Past `proValidUntil` | **Subscription Expired** | Restricted (history & bookmarks preserved) | Restricted (`Renew to Continue`) | `Renew to Continue` |

## 2. Device Management Policy Alignment
- **Previous Issue:** Profile displayed 4 raw technical `deviceId` rows under a "2-device policy" heading.
- **Stage 5 Fix (`09_profile_devices_policy.png`):**
  - Displays explicit badge: `Active: X of 2`.
  - Separates **Active Devices (Policy: up to 2 devices)** from **Inactive / Previous Sessions (not counted toward active limit)**.
  - Displays friendly device name (`Android Smartphone`, `Windows Desktop`, `Primary Smartphone`), browser (`Google Chrome`, etc.), readable last active date (`19 Dec 2026`), `Current device` badge, and `Remove` action.
  - Raw technical IDs are hidden from the student UI.

## 3. Production Pricing & Payment Restrictions
- Existing ₹99 (MTS/Postman) and ₹199 (PA/SA) Pro plans remain preserved.
- Proposed Premium packages (₹199 / ₹499 / ₹899 / ₹1,499) remain **DRAFT** (`isLive: false`, verified rejected by `/api/payment/create-order` in `test-staging-apis.ts` `8/8 PASS`).
- Live Razorpay checkout & credential rotation remain **PENDING OWNER AUTHORISATION**.
