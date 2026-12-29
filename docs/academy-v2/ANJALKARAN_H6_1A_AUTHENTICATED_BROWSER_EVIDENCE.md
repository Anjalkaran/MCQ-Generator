# ANJALKARAN — STAGE H6.1A AUTHENTICATED BROWSER EVIDENCE

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Honest Evidence Inventory

- **Prior Verified Staging/Pilot Screenshots (Stage G/H1):**
  - `final_step_51.png` (Authenticated classroom catalog)
  - `final_step_26.png` (Adaptive `1080p`/`360p` player with subtitles & speed)
  - `final_step_62.png` (Admin Video Class Management)
- **Live Production Unauthenticated Probe (H6.0/H6.1):** `POST https://anjalkaran.in/api/video/playback-token` -> `HTTP 401` (**PASS**).
- **Authenticated Browser UAT Status (H6.1A New Features: `/api/video/progress`, `uid`-scoped cache, EN/TA/HI filters, 10+ min continuous renewal, Free/Legacy Pro/Entitled/Admin live sessions):** **`BLOCKED — AWAITING_OWNER_BROWSER_AUTHENTICATION`** per `ANJALKARAN_H6_1A_OWNER_BROWSER_UAT_GUIDE.md`. Automated tests are NOT substituted for authenticated browser UAT.
