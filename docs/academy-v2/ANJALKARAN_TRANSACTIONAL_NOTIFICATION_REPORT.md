# ANJALKARAN — TRANSACTIONAL NOTIFICATION REPORT (D3)

**Status:** **Implemented & Mock/Emulator Verified** (Real WhatsApp/Email dispatch: **Disabled**; Provider credentials & templates: **Awaiting External Dependency**).  
**Modules:** `src/lib/notifications/transactional.ts`, `src/app/api/admin/notifications/route.ts`

---

## 1. Capabilities
- Supports all **11 transactional events** (`STUDENT_REGISTRATION`, `PAYMENT_CONFIRMATION`, `TEST_BATCH_ENROLMENT`, `COMPLETE_COURSE_ENROLMENT`, `BOOK_ORDER_CONFIRMATION`, `SHIPMENT_BOOKING`, `TRACKING_UPDATE`, `DELIVERY_CONFIRMATION`, `FAILED_DELIVERY`, `CANCELLATION`, `REFUND_CONFIRMATION`) in **English, Tamil, and Hindi**.
- Enforces **WhatsApp consent** (`CONSENT_REQUIRED`), **recipient validation** (`INVALID_RECIPIENT`), **idempotency** (`notificationDispatches/{idempotencyKey}`), **PII masking** in dispatch logs, and strict **mock/sandbox-only** dispatch in Stage D.
- Excludes all marketing/promotional campaigns per owner approval scope.
- Admin visibility via `GET /api/admin/notifications` (`total`, `successful`, `pending`, `failed`, `templateVersion`, `retryCount`).
