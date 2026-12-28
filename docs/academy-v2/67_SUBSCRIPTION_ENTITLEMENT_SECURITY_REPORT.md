# Stage 6 — Subscription Entitlement & Device Security Report

- **Test Script:** `scripts/verify-stage6.mjs` + `scripts/test-staging-security-and-payments.ts`
- **Result:** **10/10 Direct API Checks PASS** | **20/20 Firestore/Storage Rules PASS**

## Direct API Security Test Matrix
| # | Scenario | Endpoint | Expected | Actual Result | Status |
|---|---|---|---|---|---|
| 1 | Anonymous visitor | `POST /api/video/playback-token` | 400/401 | `HTTP 400` | **PASS** |
| 2 | Free Account student | `POST /api/video/playback-token` (Premium) | `403 SUBSCRIPTION_REQUIRED` | `HTTP 403 SUBSCRIPTION_REQUIRED` | **PASS** |
| 3 | Active `Pro — Test Series` student | `POST /api/video/playback-token` (Premium) | `403 PREMIUM_VIDEO_REQUIRED` | `HTTP 403 PREMIUM_VIDEO_REQUIRED` | **PASS** |
| 4 | Expired subscriber | `POST /api/video/playback-token` (Premium) | `403 SUBSCRIPTION_EXPIRED` | `HTTP 403 SUBSCRIPTION_EXPIRED` | **PASS** |
| 5 | Premium student requesting `DRAFT` lesson | `POST /api/video/playback-token` | `403 LESSON_UNPUBLISHED` | `HTTP 403 LESSON_UNPUBLISHED` | **PASS** |
| 6 | Premium student on Device 1 | `POST /api/video/playback-token` | `200` + opaque watermark | `HTTP 200 (AA-BDFF-A5E8)` | **PASS** |
| 7 | Premium student on Device 2 | `POST /api/video/playback-token` | `200` | `HTTP 200` | **PASS** |
| 8 | Premium student on 3rd active device | `POST /api/video/playback-token` | `403 DEVICE_LIMIT_EXCEEDED` | `HTTP 403 DEVICE_LIMIT_EXCEEDED` | **PASS** |
| 9 | Unauthenticated protected PDF proxy | `GET /api/pdf-proxy?url=.../premium-materials/...` | `401` | `HTTP 401` | **PASS** |
| 10 | Unauthenticated Admin upload URL request | `POST /api/video/upload-url` | `401` | `HTTP 401` | **PASS** |

- **UI Enforcement:** Verified in `03_pro_student_video_strict_lock.png` that `Pro — Test Series` students cannot open protected Premium lessons even in the client UI.
- **Client-Side Tampering Guard:** `firestore.rules.v2.draft` blocks students from self-modifying `isPro`, `planTier`, `proValidUntil`, or `payments/*` (`20/20` rules PASS).
