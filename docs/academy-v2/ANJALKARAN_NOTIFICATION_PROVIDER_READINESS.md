# ANJALKARAN — NOTIFICATION PROVIDER READINESS (E5)

**Status:** **Implemented & Mock/Emulator Verified** (`src/lib/notifications/transactional.ts`, `/api/admin/notifications`) | External Providers: **Awaiting Owner Provisioning**.

## 1. Verified Controls
- **11 Transactional Events (EN / TA / HI):** Registration, Payment, Test Batch, Complete Course, Book Order, Shipment Booking, Tracking Update, Delivery, Failed Delivery, Cancellation, Refund.
- **Consent & Validation:** WhatsApp requires `consentGranted === true` (`CONSENT_REQUIRED`); validates 10-digit Indian mobile / email format (`INVALID_RECIPIENT`).
- **Idempotency & Privacy:** Deduplicates via `notificationDispatches/{idempotencyKey}`; stores masked recipients (`******3210`, `s***@test.local`); marketing campaigns excluded.

## 2. External Provider Requirements Before Live Dispatch
1. **WhatsApp Business API:** Dedicated Anjalkaran WABA account, verified display number, and Meta-approved utility templates for all 11 events in EN/TA/HI (credentials stored in Secret Manager).
2. **Transactional Email:** Verified `anjalkaran.in` sending domain (`SPF`, `DKIM`, `DMARC` DNS records) + SMTP/API provider credentials in Secret Manager.
