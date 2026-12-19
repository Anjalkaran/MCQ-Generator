# Stage 6 — Study Material Access Verification

- **Files:** `src/app/api/pdf-proxy/route.ts`, `src/app/dashboard/study-material/page.tsx`, `storage.rules.v2.draft`
- **Status:** **PASS (Emulator & API Guards)**

## Supported Episode Material Structure (4 PDFs × 3 Languages = 12 per Episode)
1. Comprehensive Notes (`01_COMPREHENSIVE_NOTES_{EN,HI,TA}.pdf`)
2. Quick Revision & Shortcuts (`02_QUICK_REVISION_SHORTCUTS_{EN,HI,TA}.pdf`)
3. Practice Question Bank & Topic Mock Test (`03_PRACTICE_BANK_MOCK_TEST_{EN,HI,TA}.pdf`)
4. Detailed Answer Explanations (`04_DETAILED_ANSWER_EXPLANATIONS_{EN,HI,TA}.pdf`)

## Security & Access Controls Verified
- **SSRF Allowlist:** `/api/pdf-proxy` rejects non-Firebase HTTPS hosts with `403` (`test-staging-apis.ts` PASS).
- **Protected Path Enforcement:** `/api/pdf-proxy` rejects unauthenticated requests targeting `premium-materials/` with `401` (`verify-stage6.mjs` PASS) and verifies active subscription entitlement via Firebase Admin SDK before proxying.
- **Storage Rules:** `storage.rules.v2.draft` denies unauthenticated uploads and student writes to `study-materials/` and `premium-materials/` (`20/20` rules suite PASS).
- **UI Availability:** Study Materials library displays populated exam-mapped guides cleanly (zero `No Materials Found` defect).
