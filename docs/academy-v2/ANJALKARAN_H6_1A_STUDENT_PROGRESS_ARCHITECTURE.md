# ANJALKARAN — STAGE H6.1A STUDENT PROGRESS ARCHITECTURE

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h6/classroom-functional`

---

## 1. Server-Side & Client-Cache Architecture

| Layer | Storage / Endpoint | Security & Scoping | Purpose |
|---|---|---|---|
| Authoritative Server Store | `users/{uid}/videoProgress/{lessonId}` (Firestore via Admin SDK) | Verified Firebase ID token (`verifyPilotAccessFromRequest`) | Cross-device resume, completion %, exam & language tracking |
| Progress API | `GET` & `POST /api/video/progress` | `uid` derived solely from verified token; `lessonId` sanitized | Throttled sync (`>= 10s` interval or immediate on completion) |
| Supplementary Browser Cache | `anjalkaran_vprog_${uid}_${lessonId}`, `anjalkaran_last_video_${uid}`, `anjalkaran_vnotes_${uid}_${lessonId}` | Strictly scoped by `user.uid`; cleared on logout / `!user?.uid` | Instant UI hydration & offline/network-drop resilience |
| Firestore Rules Impact | **Zero rule changes** | Admin SDK server route | Preserves production `firestore.rules` untouched |
