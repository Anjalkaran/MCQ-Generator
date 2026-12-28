# ANJALKARAN — COD RECONCILIATION SPECIFICATION (D1.2 / D1.3)

**Status:** **Implemented & Unit/Sandbox Verified** (Official India Post COD limits/settlement schedule: **Awaiting India Post Confirmation**).

---

## 1. Official COD Parameter Mapping (`buildCodBookingPayload`)
- Maps `codr_cod: 'Y'`, `value_for_codr_cod: <rupees>`, `COD: 'Y'`, `CODVALUE: <rupees>` only when:
  - `codConfig.enabled === true`
  - `codConfig.eligibleProducts` includes the selected postal product
  - `codAmountPaise` is positive and within `minCodPaise` / `maxCodPaise`
- Rejects `COD_DISABLED`, `COD_PRODUCT_UNSUPPORTED`, `INVALID_COD_AMOUNT`, `COD_BELOW_MIN`, and `COD_EXCEEDS_MAX` deterministically.

## 2. Remittance & Reconciliation Workflow
- `GET /api/shipping/india-post` aggregates `totalDeliveredCodPaise`, `remittedCodPaise`, and `pendingRemittancePaise`.
- `POST /api/shipping/india-post` (`action: 'reconcile_cod'`) records India Post settlement UTR (`codRemitted: true`, `codRemittanceUtr`, `codRemittedAt`).
- Zero undocumented COD limits or settlement timelines are assumed or hardcoded.
