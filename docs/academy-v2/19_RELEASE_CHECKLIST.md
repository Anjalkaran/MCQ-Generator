# 19 — Production Release Checklist

**Target Branch:** `academy-v2`  
**Status:** Staging Verification & Owner Review Pending (DO NOT DEPLOY WITHOUT EXPLICIT OWNER APPROVAL)

- [x] Isolated `academy-v2` branch created from `master`
- [x] Current system audit completed (`ANJALKARAN_2.0_CURRENT_SYSTEM_AUDIT.md`)
- [x] Locked brand identity (`ANJALKARAN ACADEMY`, `#D62927`, `#0F172A`, `#F8FAFC`, `#E8B529`, `#FCE8E9`, `#15803D`) applied
- [x] Multilingual fonts (`Inter`, `Noto Sans Tamil`, `Noto Sans Devanagari`) configured & zoom unlocked
- [x] 5-tab Mobile Bottom Navigation + 6-item Desktop Sidebar implemented
- [x] 3-Level **Learn by Topic** (`/dashboard/syllabus`) with 2-tap alias search implemented
- [x] Personalized Student Dashboard (`/dashboard`) implemented
- [x] Integrated Video Classroom (`/dashboard/video-classes`) + `/api/video/playback-token` implemented
- [x] Hardened Razorpay payment APIs + entitlement-based plan catalog (`src/lib/subscriptions/plans.ts`) implemented
- [x] My Mistake Book, Daily 15-Minute Challenge, PYQ Centre, and Latest Amendment Centre implemented
- [x] Draft RBAC Firestore & Storage rules prepared (`firestore.rules.v2.draft`, `storage.rules.v2.draft`)
- [ ] Owner rotates Razorpay live secrets
- [ ] Owner approves Cloudflare Stream / Bunny Stream staging credentials
- [ ] Owner approves Draft Premium pricing (`₹199/30d`, `₹499/90d`, `₹899/180d`, `₹1,499/365d`)
- [ ] Full Firestore backup & restore rehearsal completed in staging
- [ ] Explicit owner sign-off for production deployment
