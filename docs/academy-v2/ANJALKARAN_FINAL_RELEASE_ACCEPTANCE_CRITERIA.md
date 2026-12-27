# ANJALKARAN WEBSITE — FINAL RELEASE ACCEPTANCE CRITERIA

No production cutover of Academy 2.0 or Bookstore is authorised until **all** criteria below are verified with reproducible evidence:

1. **Book Interest Production Preservation:**
   - `https://anjalkaran.in/book-request` remains publicly accessible (`200`, zero login, zero Basic Auth), preserves all existing `bookInterestRequests`, and `https://anjalkaran.in/dashboard/admin?section=book-interest` is verified by an authenticated Admin (counts, CSVs, desktop verified; `390px` mobile overflow hotfix to be verified after Stage B deployment).
2. **Security & Access Control:**
   - Unified `firestore.rules` (v2 + `bookInterestRequests`) and `storage.rules` deployed and verified with automated emulator/live RBAC tests (`0` unauthorized reads/writes).
   - Zero secrets in Git; all R2 and Razorpay secrets stored in Firebase Secret Manager.
3. **Legacy Subscriber & Payment Protection:**
   - 100% of existing `isPro` / `proValidUntil` / `subscribedCategory` users retain uninterrupted access.
   - Interactive Razorpay Test Mode checkout (`create-order`, `verify`, `webhook`, `PAYMENT RECEIPT` PDF, `payment.failed`, `refund.processed`) verified end-to-end in browser.
   - Owner-approved `/refund-policy` page and accountant-approved GST/tax invoice configuration (`OWNER_SCOPE_APPROVED` 2026-12-27).
4. **Academic & Video Readiness:**
   - `100%` MTS (25/25), Postman (60/60), PA (20/20) topic availability via `/api/syllabus/availability` (`0px` mobile overflow).
   - Formal exam APIs (`/api/exam/start`, `/api/exam/submit`, `/api/reasoning/exam-paper`, `/api/reasoning/exam-score`) pass anti-leakage and `409` duplicate submission checks.
   - Production R2 signed playback, HTTP `206` Range seeking, and 2-device enforcement verified.
5. **Bookstore & Logistics (If Launched Together):**
   - `bookStockReservations` atomic concurrency (`409` on oversell), Launch Controls (`launchControls`), shipping tariffs, and (if enabled) COD / India Post dispatch verified end-to-end.
6. **Build & Rollback Readiness:**
   - `npm run build` passes cleanly; pre-release Git tag and Firestore/App Hosting rollback procedure documented and rehearsed.
