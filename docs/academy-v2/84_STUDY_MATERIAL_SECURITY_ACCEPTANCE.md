# Stage 7 — Study Material Security Acceptance

- **Local Emulator & API Security:** **PASS**
- **Cloud Staging Storage Upload & Direct Object Test:** **BLOCKED (Awaiting `anjalkaran-staging` Cloud Storage)**

## Verified Controls
- **12 A-EP001 Educational PDFs:** All 12 files (`Comprehensive Notes`, `Quick Revision & Shortcuts`, `Practice Bank & Mock Test`, `Detailed Answer Explanations` × EN/HI/TA) hashed (SHA-256) and linked to `A-EP001` DRAFT metadata.
- **API Proxy Protection (`/api/pdf-proxy`):** Enforces explicit Firebase Storage HTTPS allowlist (`403` SSRF guard) and requires verified Firebase ID token + active eligible subscription for `premium-materials/` (`401` unauthenticated, `403` unentitled).
- **Storage Rules (`storage.rules.v2.draft`):** Verified `20/20` rules suite denies unauthenticated uploads and student writes to `study-materials/` and `premium-materials/`.
