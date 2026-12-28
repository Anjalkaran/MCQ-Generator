# 30 — Visual UX Review (Mobile 360×800, 390×844 & Desktop 1366×768)

**Branch:** `academy-v2`  
**Screenshots Captured:** **44 actual rendered PNGs** (`0px` horizontal overflow across all 44 screens)  
**Consolidated PDF:** [31_MOBILE_SCREENSHOTS.pdf](./31_MOBILE_SCREENSHOTS.pdf)  
**Original Screenshots Archive:** [ANJALKARAN_2.0_SCREENSHOTS.zip](./ANJALKARAN_2.0_SCREENSHOTS.zip)  
**E2E Mobile Recording:** [E2E_STUDENT_JOURNEY_360x800.webm](./screenshots/E2E_STUDENT_JOURNEY_360x800.webm)

---

## Student-Perspective Mobile Usability Review (`360×800`)

| Module | Immediate Clarity | One-Handed / 48px Touch | Text & Tamil/Hindi Readability | Visual Hygiene & Findings |
|---|---|---|---|---|
| **Public Homepage (`01`, `01b`, `01c`)** | Clear headline, primary `Watch Free Class` CTA, supported courses | PASS (`50px` primary CTAs) | PASS (`EN`, `தமிழ்`, `हिन्दी` fit inside `360px` header with zero clipping) | Clean brand red (`#D62927`) & navy (`#0F172A`), zero decorative bloat. |
| **Student Dashboard (`04`, `05`, `05b`, `05c`)** | Clearly separates `Examination: MTS` vs `Membership: Pro/Free` + primary dark navy `Start/Resume Learning` card | PASS (5-tab bottom nav + 2×3 quick actions) | PASS (English, Tamil & Hindi verified) | Daily 15-Minute Challenge and Today's Plan immediately accessible without excessive scrolling. |
| **Learn by Topic — Level 1 (`07`)** | Compact `50 Questions • 60 Minutes` bar, prominent search + quick chips (`BODMAS`, `POSB`, `PLI`, `Postage`, `Manual V`), collapsed subject cards | PASS | PASS | Eliminated the legacy expanded syllabus wall and giant gradient banner. |
| **Learn by Topic — Level 2 (`08`)** | Crisp `← All Subjects` back button, subject progress bar (`1/8 completed`), subject search, numbered rows `01. BODMAS` .. `08. Unitary Method` | PASS (full-width `64px+` rows) | PASS (natural wrapping, proper singular/plural `1 Note`, `10 MCQs`) | Zero `1 TESTS / 1 STUDY / CLICK TO EXPLORE` labels. Unavailable topics clearly show `Materials being prepared` / `Preparing`. |
| **Learn by Topic — Level 3 Bottom Sheet (`09`)** | Drag handle, visible close `×`, `English / தமிழ் / हिन्दी` pills, Watch Video Class, Study Notes, Practice MCQs, and 2×2 `PYQs / My Mistakes / Bookmark / Ask a Doubt` | PASS (fits inside viewport with internal scroll, bottom nav unobstructed) | PASS (zero label truncation after shortening to `PYQs` and `Bookmark`) | Zero promotional fluff (`Powered by Anjalkaran` / `2026 Exam Edition` removed). |
| **Video Classroom (`11`, `12`, `13`, `14`)** | Clear Free vs Premium badges; Locked Premium screen clearly prompts Free/Expired students; Authorized player shows Chapters, Notes, Practice & PDF tabs + opaque watermark | PASS (`-10s/+10s`, speed, low-data toggle) | PASS | Staging mock provider clearly labelled until Cloudflare Stream credentials are configured. |
| **Profile, Billing & Admin (`31–40`)** | Clear membership summary, Payment History, Registered Devices, Low-Data Mode, and Desktop 6-item sidebar + Admin Video/Subscription Management | PASS (`0px` overflow) | PASS | Fixed `360px` Profile badge clipping (`Pro`) and added `Subscription & Payment Management` tab in Admin Panel. |

## Visual Defects Found & Fixed During Stage 3 Inspection
1. **`BODMAS` search over-matching:** Removed `'arithmetic'` from `POSTAL_TOPIC_ALIASES.bodmas` in `src/lib/syllabus-search.ts` so searching `"BODMAS"` returns strictly `BODMAS` instead of all 8 Basic Arithmetic topics.
2. **Level 3 button truncation at `360px`:** Shortened `"Previous-Year Qs"` → `"PYQs"` and `"Bookmark Topic"` → `"Bookmark"` in `src/components/dashboard/topic-hub-modal.tsx`.
3. **Profile badge clipping at `360px`:** Added `min-w-0 flex-1` + `shrink-0 whitespace-nowrap` in `src/app/dashboard/profile/page.tsx`.
