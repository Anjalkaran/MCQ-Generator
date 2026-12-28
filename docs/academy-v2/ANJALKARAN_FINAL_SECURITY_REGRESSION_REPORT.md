# ANJALKARAN — FINAL SECURITY & REGRESSION REPORT (E9 / E13)

## 1. Security Emulator Suites (`61 / 61 PASS`)
- **Core Rules Matrix (`scripts/verify-stage-b1-security-emulator.mjs`):** **`41 / 41 PASS`** across Auth, Firestore, and Storage emulators (`0` rule evaluation exceptions).
- **Expanded Commercial Matrix (`scripts/verify-stage-e-security-expanded.mjs`):** **`20 / 20 PASS`** covering `bookOrders`, `bookStockReservations`, `shipmentBookings`, `notificationDispatches`, `invoiceCounters`, `refundRequests`, and `paymentOrders` (cross-account reads denied, client writes/tampering denied, Admin reads allowed).
- **Signed URL Limitation Note (E7):** Cloudflare R2 signed playback URLs (`R2_SIGNED_URL_TTL_SECONDS=600`) remain cryptographically valid up to 600s once issued; two-device lock & entitlement checks block *new* playback token issuance immediately, rather than revoking already-issued short-lived URLs mid-window.
- **Legacy Firebase Download Tokens:** Existing `firebasestorage.googleapis.com` URLs with `?alt=media&token=` bypass Storage rules by Firebase design; paid Academy 2.0 PDFs use `/api/study-material/access-url` + private R2 / `/premium-materials/**`.

## 2. Regression & Build Gate
- `npx tsc --noEmit`: **`0` errors**.
- `npm run lint`: **`0` errors** (`19` pre-existing warnings, `0` new warnings).
- Strict `npm run build`: **PASS** (`exit 0`).
- Existing `36` unit/regression tests (`verify-book-interest-validation.ts`, `37`, `39`, `42`, `45`): **`36 / 36 PASS`**.
- Stage D commercial workflow suite (`verify-stage-d-commercial-workflows.ts`): **PASS**.
- Stage C migration rehearsal (`verify-stage-c-migration-rehearsal.mjs`): **PASS (`9/9` scenarios + idempotency + prod guard)**.
