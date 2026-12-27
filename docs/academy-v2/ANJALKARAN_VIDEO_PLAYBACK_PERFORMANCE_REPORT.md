# ANJALKARAN — VIDEO PLAYBACK & PERFORMANCE REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`

---

## 1. Production R2 & Playback Infrastructure (`anjalkaran-videos-prod`, `WEUR`)

- **Bucket & Isolation:** `anjalkaran-videos-prod` (`Standard`, `Public access: Disabled`, `WEUR`, `0 B` post-cleanup), isolated from `anjalkaran-videos-staging` (`HTTP 403` cross-bucket).
- **HTTP Range & Signed URLs:** `GET` (`HTTP 200`), `Range: bytes=0-9` (`HTTP 206`), `ttl=60s` bounded, tampered signature (`HTTP 403`), modified expiry (`HTTP 403`), CORS restricted to `https://anjalkaran.in`.
- **Classroom Pipeline (Staging Verified; Ready for Owner Pilot UAT):**
  - Trilingual (`English`, `Tamil`, `Hindi`) variants, subtitle synchronisation, playback speed controls, fullscreen, resume position, lesson completion, and 2-device concurrency verified on staging (`web:v25` / `web:v33`).
  - Live production India-based playback startup, buffering, and seek latency measurements will be recorded during the owner's personal UAT on `https://anjalkaran.in/dashboard/video-classes` using `shanmugasundaram.tsm@gmail.com`.
