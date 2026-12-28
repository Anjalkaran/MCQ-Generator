# 33 — End-to-End Student Journey Verification

**Recording Artifact:** [E2E_STUDENT_JOURNEY_360x800.webm](./screenshots/E2E_STUDENT_JOURNEY_360x800.webm)  
**Viewport:** `360 × 800` (Primary Mobile)  
**Accounts Used:** Synthetic staging fixtures (`mts.free@staging.anjalkaran.local`, `mts.pro@staging.anjalkaran.local`, `tamil.student@staging.anjalkaran.local`, `hindi.student@staging.anjalkaran.local`)

## Verified Mobile Journey Sequence
1. **Public Homepage (`01`, `01b`, `01c`):** Verified English, Tamil (`தமிழ்`), and Hindi (`हिन्दी`) hero + header rendering at `360px` (`0px` overflow).
2. **Free Student (`mts.free`):** Logged in → saw New Student Dashboard (`04`) → opened Premium Video Class → verified **Locked Premium Lesson** (`14`) with Upgrade CTA.
3. **Returning MTS Pro Student (`mts.pro`):** Logged in → saw `Examination: MTS` & `Membership: Pro` (`05`) → opened Course Switcher (`06`).
4. **Learn by Topic (3-Level Flow):**
   - **Level 1 (`07`):** Saw `50 Questions • 60 Minutes`, global search, collapsed Subject Cards.
   - **Search (`10`):** Searched `BODMAS` with instant result.
   - **Level 2 (`08`):** Opened `Basic Arithmetic` → saw numbered topics `01. BODMAS` .. `08. Unitary Method` with `Subject Progress 1/8 completed (13%)`.
   - **Level 3 (`09`):** Tapped `01. BODMAS` → opened Topic Bottom Sheet with `English / தமிழ் / हिन्दी` pills, Watch Video Class, Study Notes, Practice MCQs (`10 questions available • 10 practised`), `PYQs`, `My Mistakes`, `Bookmark`, `Ask a Doubt`.
5. **Video Classroom (`11`, `12`, `13`):** Opened Free Class (`Payment of Postage`) and Premium Class (`BODMAS & Simplification` — clearly labelled Staging Mock Provider with opaque watermark, chapters `0:00 / 3:30 / 8:00`, notes, and practice links).
6. **Notes, Practice, Mistakes, Planner, Challenge, PYQ, Amendments, Billing & Profile (`15–34`):** Verified every student route with `0px` horizontal overflow.
7. **Tamil & Hindi Authenticated Dashboards (`05b`, `05c`):** Verified clean multilingual rendering without clipping.
