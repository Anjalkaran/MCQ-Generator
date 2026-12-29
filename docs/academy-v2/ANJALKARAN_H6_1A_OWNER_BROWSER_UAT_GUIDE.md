# ANJALKARAN — STAGE H6.1A OWNER BROWSER UAT GUIDE

**Date:** 29 December 2026 (IST)
**Staging / Pilot URL:** `https://anjalkaran.in/dashboard/video-classes` (and `/dashboard/admin` for Admin)
**Estimated Time:** ~20–25 minutes (including 10+ minute continuous playback test)

---

## 1. Prerequisites

- Use a normal desktop/mobile Chrome or Edge browser (no automated credentials stored).
- Complete Google Sign-In manually for each role below.

---

## 2. Step-by-Step Owner UAT Checklist

| Step | Account Role | URL & Action | Expected Result |
|---|---|---|---|
| 1 | **Pilot Account** (`shanmugasundaram.tsm@gmail.com`) | Open `/dashboard/video-classes`, filter `MTS`/`Tamil`, play `A-EP001` & `B-MATH-EP002`, seek, pause, refresh page | Both pilot lessons play; **Continue Watching** resumes at saved position; speed/subtitles/360p switch smoothly |
| 2 | **Pilot Account** (10+ min test) | Play `A-EP001` continuously for **10+ minutes** (past `600s` signed URL TTL) | Playback continues uninterrupted through automatic signed URL renewal; seeking works after 10 min |
| 3 | **Cross-Device / Cross-Account** | Sign in as Pilot on Device B (or Incognito), verify progress sync; then sign out and sign in as **Free Student** | Pilot progress syncs via `/api/video/progress`; Free student sees zero Pilot progress and **cannot** see/play `A-EP001`/`B-MATH-EP002` |
| 4 | **Legacy Pro Student** | Open `/dashboard/video-classes` and `/dashboard/syllabus` | Legacy Pro retains MCQ & PDF access; Complete Course premium videos show **Lock** icon (`403` on direct API) |
| 5 | **Administrator** | Open `/dashboard/admin` -> Video Classes | Verify draft/publish/unpublish and `isInternalPilot` controls |
