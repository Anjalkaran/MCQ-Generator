# ANJALKARAN — INDIA POST SANDBOX & INTEGRATION UAT (E4)

**Status:** **Mock & Emulator Sandbox Verified** | Live India Post API & COD Limits: **Awaiting India Post Confirmation** (`503 AWAITING_INDIA_POST_CONFIRMATION` guard active).

## Verification Matrix
| Capability | Status | Evidence / Notes |
|---|---|---|
| PIN Serviceability (`validatePinServiceability`) | **Mock Verified** | 6-digit Indian PIN + restricted PIN list verified (`verify-stage-d-commercial-workflows.ts`). |
| Weight & Product Limits (`1g–35,000g`) | **Mock Verified (Needs Product Confirmation)** | Generic bounds enforced; exact per-product India Post limits await official confirmation. |
| COD Payload (`codr_cod`, `value_for_codr_cod`, `COD`, `CODVALUE`) | **Mock Verified** | Validated against `IndiaPostCodConfig`; rejects `COD_DISABLED`, `COD_PRODUCT_UNSUPPORTED`, out-of-bounds amounts. |
| Idempotent Sandbox Booking & Manual Fallback | **Sandbox Verified (Emulator)** | `shipmentBookings/{idempotencyKey}` duplicate protection + `recordManualShipmentFallback` (`DISPATCHED`). |
| 11-State Tracking & Unknown Event Handling | **Mock Verified** | Maps India Post events safely; preserves state on unknown events. |
| Live India Post API Credentials & Settlement | **Awaiting India Post Confirmation** | Live mode returns `503 AWAITING_INDIA_POST_CONFIRMATION`; zero real shipments created. |
