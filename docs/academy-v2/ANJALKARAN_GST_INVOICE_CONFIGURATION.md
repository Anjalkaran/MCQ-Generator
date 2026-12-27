# ANJALKARAN — GST & INVOICE CONFIGURATION REPORT (D4.1 / D4.2)

**Status:** **Implemented & Emulator Verified** (Live activation: **Awaiting Accountant Approval**).  
**Module:** `src/lib/tax/tax-engine.ts`

---

## 1. Configurable Tax Engine
- Supports product-specific rules for `PRINTED_BOOK`, `TEST_BATCH`, `COMPLETE_COURSE`, `SHIPPING`, and `COD_FEE`.
- Deterministic integer-paise calculation (`calculateLineTax`) supports both `INCLUSIVE` and `EXCLUSIVE` pricing, intra-state `CGST + SGST` split vs inter-state `IGST`, exemptions, and discounts.
- **Zero Hardcoded Unapproved Rates:** `DEFAULT_UNAPPROVED_TAX_CONFIG` has `accountantApproved: false` and `gstRateBps: 0`. `assertTaxConfigApprovedForLive()` blocks live commercial activation (`TAX_CONFIG_PENDING_ACCOUNTANT_APPROVAL`) until accountant sign-off.
- **Concurrency-Safe Sequential Numbering:** `allocateNextInvoiceNumber` uses Firestore transactions (`invoiceCounters/{TEST_?}{INVOICE|CREDIT_NOTE}_{FY}`) to issue `TEST-INV-2026-27-00001` / `TEST-CN-2026-27-00001` in test mode.
