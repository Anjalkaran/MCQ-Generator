# ANJALKARAN — PRODUCTION & ACADEMY BRANCH INTEGRATION MATRIX

**Production Release Branch:** `release/book-request-prod` (`78371b69`, branched from `master` `308a9ffc`)  
**Academy Stabilisation Branch:** `stage-a/stabilisation` (from `academy-v2` `9e1e3ae7`)

| File | Status in `release/book-request-prod` | Status in `stage-a/stabilisation` | Cutover Action Required |
|---|---|---|---|
| `src/lib/bookstore/interest-catalog.ts` | 9-book catalog (`39` lines) | 9-book catalog + `normalizeIndianMobile` (`46` lines) | Keep `stage-a/stabilisation` version (preserves prod + fixes TS route export). |
| `src/app/book-request/page.tsx` | Identical UI (`(Free)` removed in `13f8ccbb`) | Identical UI + `privacyNotice` type fix | Keep `stage-a/stabilisation` version. |
| `src/app/api/book-request/route.ts` | Exports `normalizeIndianMobile` (causes `.next/types` TS error) | Imports `normalizeIndianMobile` from `interest-catalog.ts` + typed `Set<InterestExamCode>` | Keep `stage-a/stabilisation` version. |
| `src/app/api/bookstore/admin/interest/route.ts` | Admin-only 9-book demand + CSV + `isSyntheticQa` | Same API + `BookstoreManagement` integration | Reconcile minor diffs (`14` lines) at Academy 2.0 merge. |
| `src/components/admin/book-interest-management.tsx` | Standalone component + `selections` display + `contactFilter` (`78371b69`) | Earlier version without `selections` / `contactFilter` (plus `bookstore-management.tsx` has its own tab) | **Port `78371b69` enhancements** (`bookResponses` per-customer display & `contactFilter`) + mobile overflow fix into `academy-v2` before cutover. |
| `src/app/dashboard/admin/page.tsx` | Legacy Admin + `BookInterestManagement` (`?section=book-interest`) | Simplified 6-category Admin (`bookstore` section includes Book Interest) | Keep `academy-v2` simplified Admin; add `?section=book-interest` alias redirecting/opening `BookInterestManagement` directly so existing production URLs remain valid. |
| `src/components/admin/admin-overview.tsx` | Legacy Overview + `Book Interest` link | Replaced by `academy-v2` simplified Admin dashboard | Ensure `Book Interest` shortcut remains visible in `academy-v2` Admin. |
| `firestore.rules` | Scoped `bookInterestRequests` (`isAdmin()`) + `bookstoreConfig` + legacy `request.auth != null` | Permissive `request.auth != null` (`firestore.rules.v2.draft` has full v2 rules) | **Merge `bookInterestRequests` & `bookstoreConfig` rules into `firestore.rules.v2.draft`** and promote to `firestore.rules` in Stage B. |
