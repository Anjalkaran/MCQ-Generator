# ANJALKARAN — BOOK INTEREST PRODUCTION UAT REPORT

**Production URLs Tested:**
- Admin Dashboard: `https://anjalkaran.in/dashboard/admin` and `https://anjalkaran.in/dashboard/admin?section=book-interest`
- Public Form: `https://anjalkaran.in/book-request`
- Deployed Revision: `release/book-request-prod` (`78371b69`) on `anjalkaran-new` (`quizwiz-be479`)

**PII Handling:** Zero customer names, mobile numbers, or personal details are included in screenshots or this report.

---

## 1. Functional Verification Results

| Check | Status | Observed Evidence |
|---|---|---|
| Admin Navigation Visibility | **PASS** | Top `Book Interest` header button, `Content Hub -> Book Interest`, and `← Back to hub` all visible and functional. |
| Direct URL Access | **PASS** | `https://anjalkaran.in/dashboard/admin?section=book-interest` opens Book Interest directly after initialization. |
| Admin-Only Access Enforcement | **PASS** | Unauthenticated `GET /api/bookstore/admin/interest` returns `401`; `/dashboard/admin` redirects unauthenticated users to `/auth/login`. |
| Summary Metrics (Non-Synthetic) | **PASS** | Unique Interested Customers: `36`; MTS: `41`; Postman/MG: `36`; PA/SA: `60`; Total Book Requests: `137` (`41+36+60`); Today / Last 7 Days: `36 / 36`. |
| 9-Book / 27-Edition Matrix | **PASS** | All 9 planned books × 3 languages (`English`, `Tamil`, `Hindi`) + `Not Interested` + `Total Interested` rendered accurately (`13+14+14=41`, `11+12+13=36`, `20+20+20=60`). |
| Customer List & Registration Dates | **PASS** | `36` records rendered (matching `36` unique customers), showing `27/12/2026` dates, exam tags, book selections, and status selector. |
| Search & Filters | **PASS** | Search matched subset (`2` records) and non-matching (`0`); Exam filter (`All 36`, `MTS 14`, `Postman 13`, `PA 20`) & Status filter (`Pending 36`) verified. |
| CSV Exports | **PASS** | `Demand Summary CSV` (`anjalkaran-book-demand.csv`) and `Customer Responses CSV` (`anjalkaran-book-interest.csv`) triggered cleanly. |
| Desktop Layout (`1280×800`) | **PASS (minor overlap)** | `main` `1009px`, `table` `927px`, no horizontal overflow; fixed right-side "Follow Us" social strip slightly overlaps `Total Interested` header/row 1. |
| Mobile Layout (`390×844`) | **DEFECT FOUND** | `main` expands to `507.77px` (`body` `375px`), causing horizontal clipping of `Customer Responses CSV` button, right-column summary cards, and right-hand table columns (`table` `441.77px`), plus "Follow Us" strip overlap. |

## 2. Isolated Hotfix Proposal (Not Deployed in Stage A)

- Wrap `BookInterestManagement` root with `min-w-0 max-w-full overflow-x-hidden`, make CSV action buttons wrap cleanly (`w-full sm:w-auto`), ensure the 9-book table container uses `w-full max-w-full overflow-x-auto` inside a constrained flex/grid parent (`min-w-0`), and hide or offset the fixed right-side `SocialLinksSidebar` on `/dashboard/admin` so it never overlaps admin tables or action buttons.
- Also apply the Stage A `normalizeIndianMobile` extraction (`src/lib/bookstore/interest-catalog.ts`) and `privacyNotice` type fix to `release/book-request-prod` if another isolated production hotfix is approved before Academy 2.0 cutover.
