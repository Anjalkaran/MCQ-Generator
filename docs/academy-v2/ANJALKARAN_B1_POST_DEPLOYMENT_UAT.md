# ANJALKARAN — B1 POST-DEPLOYMENT PRODUCTION UAT

**Production Project:** `quizwiz-be479` (`https://anjalkaran.in`)  
**Verified After Deployment Of:** Firestore ruleset `7a272bd7-6d19-477c-8d64-fc6a217f1ce8` and Storage ruleset `d42d5055-0ac2-4644-b54e-751ce16fe9cb` (`2026-12-27T10:30:53Z`).

## 1. Public & Security Denial Checks
- `https://anjalkaran.in/` → `200`
- `https://anjalkaran.in/book-request` → `200`
- `https://anjalkaran.in/api/book-request` → `200`
- `https://anjalkaran.in/auth/login` → `200`
- `https://anjalkaran.in/dashboard/upgrade` → `200`
- Unauthenticated `GET /api/bookstore/admin/interest` → `401`
- Unauthenticated Firestore REST `users` → `403`
- Unauthenticated Firestore REST `bookInterestRequests` → `403`
- Unauthenticated Storage REST `temp-materials/probe/test.txt` → `403`

## 2. Authenticated Production Browser Verification (Zero PII Exposed)
- **Admin Dashboard & Book Interest (`/dashboard/admin?section=book-interest`):** Loaded cleanly (`200`), zero permission errors. Overview metrics intact: Total Students `1,587`, Pro Members `14`, Total Topics `355`, Question Bank `29`, System Health `Operational`.
- **Book Interest Counts & 9-Book Matrix:** Unique Interested Customers `36`, Total Book Requests `137` (`MTS` `41`, `Postman/MG` `36`, `PA/SA` `60`, Today/Last 7 Days `36 / 36`), all 9 books × 3 languages intact.
- **Study Materials (`/dashboard/study-material`):** Loaded cleanly (`200`), zero permission errors, `General Materials (8 items)` with `Open PDF` controls intact.
- **Student Dashboard (`/dashboard`):** Loaded cleanly (`200`), zero permission errors, all 5 course cards (MTS, Postman, PA/SA, IP, PS Group B) intact.

**Result:** **B1 COMPLETE AND VERIFIED** — Zero functional regressions, all P0 exposures remediated.
