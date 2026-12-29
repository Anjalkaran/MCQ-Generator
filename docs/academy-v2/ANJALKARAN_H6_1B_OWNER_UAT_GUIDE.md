# ANJALKARAN — STAGE H6.1B OWNER BROWSER UAT GUIDE

**Date:** 29 December 2026 (IST)
**Stop Gate:** **`STAGE_H6_1B_READY_FOR_OWNER_BROWSER_LOGIN`**

---

## 1. Staging Session Details (Section 3 Checklist)

1. **Exact Staging Website URL:** `https://anjalkaran-staging-web-2l6vch6uza-el.a.run.app` (also `https://anjalkaran-staging-web-1067637671042.asia-south1.run.app`)
2. **Exact Classroom Page URL:** `https://anjalkaran-staging-web-2l6vch6uza-el.a.run.app/dashboard/video-classes`
3. **Exact Admin Classroom Management URL:** `https://anjalkaran-staging-web-2l6vch6uza-el.a.run.app/dashboard/admin` -> **Learning Content** -> **Video Classes**
4. **Staging Deployment Revision & Commit SHA:** `anjalkaran-staging-web-00035-xfr` (`stage-h6/classroom-functional` @ **`abba7cc7`**)
5. **Required Test Accounts & Entitlement Roles:**
   - **Pilot Student:** `shanmugasundaram.tsm@gmail.com` (in `pilotAllowlistEmails` + `ADMIN_EMAILS`)
   - **Free Student:** Ordinary Google account with `isPro: false` (e.g., `subasrishanmugasundaram@gmail.com`)
   - **Legacy Pro Student:** Existing `isPro: true` (`planTier: 'pro'`) test account
   - **Administrator:** Owner Admin Google account
6. **Available Internal Pilot Lesson Details:**
   - `pilot-a-ep001` (`A-EP001` — Postal Knowledge Tamil Classroom V5, `isInternalPilot: true`)
   - `pilot-b-math-ep002` (`B-MATH-EP002` — BODMAS & Simplification Tamil Digital Pen, `isInternalPilot: true`)
7. **Browser Authentication Instructions:**
   - Open the staging URL in a normal Chrome/Edge browser (complete staging Basic Auth prompt if shown, then click **Sign in with Google** manually).
   - Do **not** share passwords, OTPs, recovery codes, or session cookies.
   - Use an Incognito/separate browser profile when switching between Pilot, Free, Legacy Pro, and Admin accounts.
8. **Expected UAT Session Duration:** **~25–30 minutes** (including the mandatory **10+ minute** continuous playback test past the `600s` signed URL expiry).

---

## 2. Step-by-Step Browser UAT Checklist

1. **Pilot Account (`shanmugasundaram.tsm@gmail.com`):**
   - Open `/dashboard/video-classes` -> test `MTS`/`POSTMAN`/`PA` and `English`/`Tamil`/`Hindi` filters.
   - Play `A-EP001` and `B-MATH-EP002` -> test speed (`1.25x`/`1.5x`), Tamil WebVTT subtitles, `360p` low-data switch, seek, pause, and browser refresh (**Continue Watching** + `/api/video/progress` resume).
   - **10+ Minute Continuous Playback:** Let `A-EP001` play continuously past 10 minutes (`600s` signed URL TTL) -> verify automatic renewal without interruption and seek after 10 min.
   - **Cross-Device Sync:** Open on a second browser/mobile with the same Pilot account -> verify saved position, notes, and completion % sync.
2. **Free Student (`subasrishanmugasundaram@gmail.com`) & Legacy Pro Student:**
   - Verify internal pilot lessons (`A-EP001`, `B-MATH-EP002`) are hidden/denied (`403`).
   - Verify Legacy Pro retains MCQ & PDF access while Complete Course premium videos show the **Lock** icon.
   - Verify previous Pilot student progress/notes are NOT visible.
3. **Administrator:**
   - Open `/dashboard/admin` -> **Video Classes** -> verify Draft/Preview/Publish/Unpublish and `isInternalPilot` controls.
