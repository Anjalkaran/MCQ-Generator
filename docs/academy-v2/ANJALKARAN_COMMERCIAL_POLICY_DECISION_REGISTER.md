# ANJALKARAN — COMMERCIAL POLICY DECISION REGISTER (B4)

**Status:** All commercial launch controls remain **DISABLED** (`Complete Course: COMING_SOON`, `Printed Book Sales: COMING_SOON`, `UPGRADE_POLICY.activeInProduction: false`). Zero GST rates, HSN/SAC codes, or legal policies have been invented.

---

## Policy Decisions Required From Owner Before Commercial Activation

| # | Policy Area | Current State | Owner Decision Required |
|---|---|---|---|
| 1 | **Registered Business & GST Details** | Not configured (`PAYMENT RECEIPT` only) | Confirm legal entity name, registered address, and GSTIN (or non-GST status). |
| 2 | **Tax-Inclusive vs Tax-Exclusive Pricing** | Prices in INR (`v2026.12.v1`) | Confirm whether listed course/book prices are tax-inclusive or tax-exclusive. |
| 3 | **Printed Book Tax Treatment** | No tax calculation applied | Confirm applicable GST / HSN classification for printed books. |
| 4 | **Digital Course Tax Treatment** | No tax calculation applied | Confirm applicable GST / SAC classification for online courses & test batches. |
| 5 | **Shipping Charges** | `bookstoreConfig/shipping.active = false` | Approve flat, weight-based, or free-above-threshold shipping tariff. |
| 6 | **Cash on Delivery (COD) Charges** | Not implemented (prepaid Razorpay only) | Confirm whether India Post COD is required and specify COD fee / eligibility rules. |
| 7 | **India Post Automated vs Manual Shipping** | Manual tracking & printable packing slip/label implemented | Confirm whether automated India Post API booking is required or manual dispatch is sufficient for launch. |
| 8 | **Refund Eligibility** | No `/refund-policy` page in codebase | Provide legal refund eligibility rules for digital courses, test batches, and printed books. |
| 9 | **Cancellation Conditions** | Not enabled | Define order cancellation window (e.g., pre-dispatch only) and fee rules. |
| 10 | **Return Shipping & Failed Delivery / RTO** | Not enabled | Define who bears return shipping and how RTO (Return to Origin) parcels are refunded/reshipped. |
| 11 | **Invoice Numbering & Credit Notes** | Receipt ref `RCPT-*` only | Confirm financial-year sequential invoice numbering and credit note format if GST-registered. |
| 12 | **Transactional WhatsApp & Email Notifications** | Static `SUPPORT_WHATSAPP_URL` only | Approve provider (e.g., Meta WhatsApp Cloud API / Interakt / SMTP) and message templates before implementation. |
| 13 | **Complete Course & Bookstore Launch Timing** | `COMING_SOON` (`launchControls`) | Confirm go-live dates for Complete Courses, `UPGRADE_POLICY`, and Bookstore sales. |
