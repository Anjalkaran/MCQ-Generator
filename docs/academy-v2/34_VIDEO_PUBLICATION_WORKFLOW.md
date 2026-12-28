# 34 — Premium Video Publication Workflow Verification

**Component:** `src/components/admin/video-class-management.tsx`  
**Backend API:** `src/app/api/video/playback-token/route.ts`  
**Streaming Adapter:** `src/lib/video/provider.ts` (`youtube` + `cloudflare_stream` + `mock_staging`)

---

## Verified End-to-End Lifecycle (Staging Emulator)

| Stage | Action | Result | Notes |
|---|---|---|---|
| **Admin Creation** | 5-Step Add New Lesson Wizard (`Basic Info → Language Assets → Resources → Access Control → Publication`) | **IMPLEMENTED & VERIFIED** | Enforces unique `episodeId`, supports EN/TA/HI asset IDs, chapters, PDF & MCQ links, Free/Premium tier, Preview as Student, Save Draft / Schedule / Publish. |
| **Admin Bulk Import** | Load Sample `B-MATH-EP001` `manifest.json` → Validate → Confirm & Import as DRAFT | **PASS** | Validated in authenticated desktop browser; imported as `DRAFT` into Firestore `lessons` (never auto-published; duplicate `episodeId` rejected). |
| **Draft Isolation** | Student `/dashboard/video-classes` queries `where('status', '==', 'PUBLISHED')` | **PASS** | `DRAFT` and `ARCHIVED` lessons remain invisible to students. |
| **Free Student Lock** | `mts.free` opens Premium lesson | **PASS** | Locked card + Upgrade CTA displayed (`14_locked_premium_lesson.png`). |
| **Expired Subscriber Lock** | `expired.sub` requests `/api/video/playback-token` | **PASS** | Server returns HTTP `403 SUBSCRIPTION_EXPIRED`; player blocked. |
| **Authorized Premium Student** | `premium.video` / `mts.pro` opens Premium lesson | **PASS** | Server returns HTTP `200`, opaque masked watermark (`AA-XXXX-XXXX`), `allowDownload: false`, language switcher, chapters, notes, and local resume persistence. |
| **Real Cloudflare Stream Binary Playback** | Live RS256 signed iframe streaming | **BLOCKED BY EXTERNAL CONFIG** | Adapter implemented in `src/lib/video/provider.ts`; requires owner Cloudflare Stream credentials. Clearly identified as Staging Mock Provider until configured. |
