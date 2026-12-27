# ANJALKARAN — INDIA POST INTEGRATION REPORT (D1)

**Status:** **Implemented & Sandbox/Unit Verified** (Live India Post API credentials & COD confirmation: **Awaiting External Dependency**; real shipments strictly disabled).  
**Module:** `src/lib/shipping/india-post.ts`, `src/app/api/shipping/india-post/route.ts`

---

## 1. Architecture & Capabilities
- **Modular Server-Side Provider:** Supports PIN serviceability (`validatePinServiceability`), parcel weight bounds (`1g–35,000g`), dimensions, `SPEED_POST` / `REGISTERED_PARCEL` / `BUSINESS_PARCEL`, sandbox booking (`IN...IN`), idempotency (`shipmentBookings/{idempotencyKey}`), tracking event mapping, and manual fallback (`recordManualShipmentFallback`).
- **Controlled 11-State Machine:** `PENDING_PACKING` → `READY_TO_SHIP` → `BOOKING_PENDING` → `BOOKED` → `DISPATCHED` → `IN_TRANSIT` → `OUT_FOR_DELIVERY` → `DELIVERED` / `DELIVERY_FAILED` → `RETURNED` / `CANCELLED`. Unknown India Post event codes are safely preserved (`unknownEvent: true`) without crashing state transitions.
- **Live Guard:** `mode: 'live'` returns `503 AWAITING_INDIA_POST_CONFIRMATION` unless `INDIA_POST_API_BASE_URL`, `INDIA_POST_API_KEY`, and `codConfig.confirmedByIndiaPost` are explicitly configured.
