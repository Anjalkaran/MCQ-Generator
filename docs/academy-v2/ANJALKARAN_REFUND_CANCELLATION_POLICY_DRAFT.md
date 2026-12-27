# ANJALKARAN — REFUND & CANCELLATION POLICY DRAFT (D4.3 / D4.4)

**Status:** **Draft Page & Admin Workflow Implemented** (`/refund-policy`, `/api/admin/refunds`) — **Awaiting Owner Approval Before Publishing Terms**.

---

## 1. Technical Implementation
- **`src/app/refund-policy/page.tsx`:** Dedicated route with `noindex, nofollow` metadata and an explicit **`DRAFT POLICY — AWAITING OWNER APPROVAL`** banner covering printed books, digital Test Batches & Complete Courses, cancellations, damaged books, RTO deliveries, and support contact.
- **`src/app/api/admin/refunds/route.ts`:** Authenticated student submission (`PENDING_REVIEW`) and Admin review (`REJECTED`, `APPROVED_PENDING_REFUND`, `REFUNDED_TEST_MODE`) with credit-note allocation (`allocateNextInvoiceNumber`) and `restoreInventory` flag. Zero live Razorpay refunds executed.
