# Stage 5 — Mobile Usability & Regression Results

- **Viewports Tested:** `320 × 568`, `360 × 800`, `390 × 844`, `412 × 915`, `1366 × 768`
- **Horizontal Overflow:** `0px` across all 33 verified captures

## 1. Automated Regression Suites (100% PASS)
| Suite | Script | Result |
|---|---|---|
| Academy 2.0 Unit & Regression Tests | `scripts/verify-academy-v2.ts` | **9/9 PASS** |
| Firestore & Storage Security Rules | `scripts/test-staging-security-and-payments.ts` | **20/20 PASS** |
| Staging APIs, Payment Sandbox & Protected Video | `scripts/test-staging-apis.ts` | **8/8 PASS** |
| Stage 5 Strict Visual & Functional Browser QA | `scripts/capture-stage5-visuals.mjs` | **33/33 VALID, 0 REJECTED** |

## 2. Mobile UX Refinements Verified
- **Dashboard (`05_dashboard_free.png`, `06_dashboard_pro.png`):** Compact greeting & membership card, compact white/red-accent Continue Learning card, 3-column Quick Actions (EN) / 2-column (TA/HI) placed **above** Daily Challenge, Today's Learning Target prominently visible.
- **Learn by Topic (`17_learn_by_topic_level1.png`, `18_learn_by_topic_level2.png`):** Added compact `All | Part A | Part B` filter, replaced clipped horizontal shortcut strip with wrapped pills, removed duplicate `Preparing` + `Materials being prepared` labels.
- **Video Library & Player (`19_video_library_mobile.png`, `20_video_player_viewport.png`):** Zero `FREE` badge overlap with `ANJALKARAN ACADEMY`, duration shown on cards, visible 16:9 player viewport captured cleanly.
- **Study Materials, Bookmarks, Amendments, Exam History (`21`–`24`):** Study Materials populated (fixed empty state), BODMAS equal-precedence left-to-right rule added, Bookmarks display readable topic names (`BODMAS`), Amendments show single readable date (`18 Jun 2024`) + `S.O. 2352(E)` reference, Exam History converted to mobile cards.
