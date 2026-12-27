# ANJALKARAN — BOOKSTORE UAT REPORT (D2)

**Status:** **Staging Verified (`web:v28`–`v32`) + Stage D Schema/COD Extensions Implemented** (`Printed Book Sales` remains **`COMING_SOON`** via `platformConfig/launchControls`).

---

## 1. Preserved 9-Book / 27-Edition Catalogue & Launch Controls
- Preserves the 9 planned books × 3 language editions (27 planned editions) and live `/book-request` registrations (`36` customers / `137` requests in production) strictly separated from commercial `bookOrders`.
- `src/lib/bookstore/types.ts` extended with additive `paymentMethod?: 'RAZORPAY_PREPAID' | 'INDIA_POST_COD'`, `codFeePaise?`, and `taxPaise?`.
- `BOOK_SALES_COMING_SOON` (`403`) remains enforced on `/api/bookstore/checkout` until separate owner launch approval.
