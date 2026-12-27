# ANJALKARAN — STAGE F PRODUCTION READINESS AUDIT (F1)

**Stage F Branch:** `stage-f/cutover-prep` (from `stage-e/release-candidate` `a2c46749`, tag `stage-f-baseline-a2c46749`)  
**Production Baseline:** `quizwiz-be479` (`master` `308a9ffc`, `release/book-request-prod` `78371b69`, `hotfix/book-interest-mobile` `36725aa3`, Firestore `7a272bd7-6d19-477c-8d64-fc6a217f1ce8`, Storage `d42d5055-0ac2-4644-b54e-751ce16fe9cb`).

## 1. Stage A–E Verification Summary
- **Auth, Profiles & Backward Compatibility:** `1,592` production `users` audited read-only; `entitlements.ts` preserves all legacy `isPro` / `proValidUntil` / `subscribedCategory` records; `scripts/migrate-prod-to-academy-v2.ts` rehearsed across `9` scenarios (`PASS`).
- **Book Interest:** Live at `https://anjalkaran.in/book-request` and `/dashboard/admin?section=book-interest` (`38` customers, `143` requests, `8/8` viewports `320`–`1920px` PASS).
- **Security & Build:** `61/61` emulator security checks, `36/36` unit tests, `tsc --noEmit` (`0`), `npm run lint` (`0`), strict `npm run build` (`PASS`).

## 2. Outstanding Production Cutover Blockers
1. Owner creation of `anjalkaran-videos-prod` + Secret Manager secrets in `quizwiz-be479` + GCP `$5.00` budget alerts.
2. Accountant sign-off on `TaxConfig` (`accountantApproved: true`) & Owner sign-off on `/refund-policy`.
3. Interactive Razorpay Test Mode browser checkout + Live Mode webhook setup for new packages.
4. External India Post API + COD confirmation, WhatsApp Business API, and Email DNS/SMTP credentials (if launching Bookstore automated shipping/notifications at cutover).
5. Owner approval of Stage F Final Gate before executing `quizwiz-be479` backup, migration, and cutover.
