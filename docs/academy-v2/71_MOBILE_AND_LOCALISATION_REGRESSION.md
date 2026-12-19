# Stage 6 — Mobile, Tablet & Localisation Regression Report

- **Verification Script:** `scripts/verify-stage6.mjs` (supplementing Stage 5's 33-screen matrix)
- **Approved Tamil Navigation Verified:** `முகப்பு | பாடங்கள் | பயிற்சி | தேர்வு | கணக்கு`
- **Limitation Disclosed:** Tests executed via headless Chromium device emulation (`playwright-core`); physical Android handset UAT is pending Cloud Staging deployment (`anjalkaran-staging`) for owner testing on real smartphones.

## Multi-Viewport Overflow Matrix (Tamil Interface)
| Viewport | Device Class | Overflow | Status | Evidence |
|---|---|---|---|---|
| `320 × 568` | Small Android / iPhone SE | `0px` | **PASS** | `viewportOverflowMatrix` + Stage 5 `12_tamil_dashboard_320px.png` |
| `360 × 800` | Standard Android (Primary) | `0px` | **PASS** | `03_pro_student_video_strict_lock.png` |
| `375 × 812` | Compact Modern Mobile | `0px` | **PASS** | `04_tamil_dashboard_375x812.png` |
| `390 × 844` | Standard Modern Mobile | `0px` | **PASS** | `viewportOverflowMatrix` + Stage 5 `16_hindi_dashboard_390px.png` |
| `412 × 915` | Large Android | `0px` | **PASS** | `viewportOverflowMatrix` + Stage 5 `23` & `24` |
| `768 × 1024` | Tablet | `0px` | **PASS** | `05_tamil_dashboard_tablet_768x1024.png` |
| `1366 × 768` | Desktop / Admin | `0px` | **PASS** | `01_admin_a_ep001_validation_preview.png`, `02_admin_a_ep001_imported_as_draft.png` |
