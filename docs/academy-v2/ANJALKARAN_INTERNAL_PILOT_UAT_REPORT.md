# ANJALKARAN — INTERNAL PILOT UAT REPORT

**Date:** 27 December 2026
**Branch:** `stage-g/production-pilot`
**Status:** `AWAITING_OWNER_APPROVAL_AND_PILOT_EMAIL`

---

## 1. Pilot Gate State (`src/lib/cutover/pilot-gate.ts`)

| Flag | Current Value | Requirement |
|---|---|---|
| `academyV2PublicEnabled` | `false` | Must remain `false` throughout Stage G |
| `pilotAllowlistEmails` | `[]` | Populate **only** after owner confirms pilot email(s) |
| `r2ProdBucketReady` | `false` | Set `true` **only** after `verify-prod-r2.mjs` passes 9/9 |
| Commercial activation flags | `DISABLED` | Complete Course, Bookstore, Shipping, Notifications remain off |

---

## 2. Pre-Deployment Gate Requirements

Before any internal production pilot revision is deployed to `quizwiz-be479`:
1. Owner creates `anjalkaran-videos-prod` + scoped token and passes `npx tsx scripts/verify-prod-r2.mjs` (`9/9 PASS`).
2. Owner confirms exact internal pilot account email(s) for `pilotAllowlistEmails`.
3. Owner approves the exact release diff, deployment scope, and rollback command (`git revert` / Firebase App Hosting previous rollout rollback).
4. **No production data migration** runs during internal pilot without separate explicit owner approval.

---

## 3. Video Classroom Pipeline Readiness (Verified on Staging `web:v25` / `web:v33`)

- Trilingual video variants (`EN`, `TA`, `HI`) supported in `video-classroom-player.tsx` and `/api/video/playback-token`.
- Signed R2 playback URLs (`600s` TTL), HTTP `206` Range seeking, playback speed controls, fullscreen, resume position persistence, lesson completion tracking, and 2-device enforcement verified on staging (`anjalkaran-staging`).
- Unapproved classroom pilots (`A-EP001`) remain `DRAFT`.
