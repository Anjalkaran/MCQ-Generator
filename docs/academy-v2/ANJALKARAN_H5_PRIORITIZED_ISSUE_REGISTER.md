# ANJALKARAN — STAGE H5 PRIORITIZED ISSUE REGISTER

**Date:** 29 December 2026 (IST)

| ID | Severity | Area | Description | Current Mitigation / Next Step |
|---|---|---|---|---|
| `H5-001` | **P1** | Stabilization Monitoring | 24h, 48h, and 72h elapsed production monitoring windows have not yet elapsed (currently T+37m post-go-live). | Collect Cloud Run logs, Firestore counts, and cost metrics at 24h, 48h, and 72h. |
| `H5-002` | **P1** | Classroom Video Gate | Continuous 10-minute signed URL auto-renewal live browser test (`DEFERRED_TO_CLASSROOM_ACTIVATION_GATE`) + BODMAS digital-pen pacing refinements. | Mandatory before public classroom video activation. |
| `H5-003` | **P2** | Ordinary Pro Student Browser UAT | Live browser walkthrough by an ordinary existing Pro student (non-admin) awaiting owner-assisted normal-browser session. | Verify alongside 24h/48h stabilization window. |
| `H5-004` | **P2** | IP Syllabus & Trilingual Queue | `11` IP syllabus topic gaps (`60/71`) and `10,295` pending TA/HI MCQ translations (`HTTP 429`). | IP sales remain held; English fallback active for TA/HI. |
| `H5-005` | **P3** | Cold-Start Latency | Root `/` cold request measured `5,875 ms` (subsequent routes `593–1,634 ms`). | Monitor Cloud Run min-instances vs cost during 72h window. |

*(Zero P0 critical security, auth, data-integrity, or entitlement defects detected.)*
