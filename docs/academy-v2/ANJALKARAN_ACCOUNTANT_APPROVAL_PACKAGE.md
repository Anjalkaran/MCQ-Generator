# ANJALKARAN — ACCOUNTANT APPROVAL PACKAGE (E6)

**Purpose:** Formal accountant sign-off required before enabling live GST/tax invoices (`assertTaxConfigApprovedForLive` blocks live commercial activation while `accountantApproved === false`).

## Configuration Items Requiring Accountant Confirmation
1. **Business Identity & GSTIN:** Confirm legal entity name, registered address, state of supply (`sellerState`), and GSTIN (or tax-exempt status).
2. **Pricing Model:** Confirm whether listed prices (`v2026.12.v1` INR) are `INCLUSIVE` or `EXCLUSIVE` of GST.
3. **Product & Service Classifications (HSN / SAC & Rates):**
   - Printed Examination Books (`PRINTED_BOOK`): Confirm HSN code & GST rate (e.g., exempt vs taxable).
   - Online Test Batches (`TEST_BATCH`) & Complete Courses (`COMPLETE_COURSE`): Confirm SAC code (e.g. `999293`) & GST rate.
   - Shipping Charges (`SHIPPING`) & COD Fee (`COD_FEE`): Confirm composite/ancillary tax treatment.
4. **Invoice Numbering & Credit Notes:** Confirm financial-year sequential format (`INV-2026-27-00001`, `CN-2026-27-00001`, concurrency-safe via `invoiceCounters`) and `CGST + SGST` (intra-state) vs `IGST` (inter-state) layout.
5. **Verified Engine Tests:** `calculateLineTax` (inclusive/exclusive, intra-state/inter-state, discounts) and `allocateNextInvoiceNumber` passed in `verify-stage-d-commercial-workflows.ts`, and `%PDF-` receipt generation passed in `39-verify-upgrades-and-receipts.ts`.
