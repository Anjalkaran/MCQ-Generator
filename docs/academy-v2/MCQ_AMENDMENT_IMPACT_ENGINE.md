# AMENDMENT MONITORING & IMPACT ENGINE

- **Monitored Sources:** 12 official GoI / India Post registries (Daily: Post Office Act/Rules/Regulations, GSPR/SB Orders, DoPT/GDS Rules, DoP Syllabi; Weekly: PSB Org, PLI/RPLI, Postal Manuals).
- **Change Detection:** SHA-256 checksum comparison against cached source registry prevents duplicate processing.
- **Honest Failure Handling:** Unreachable official portals are logged as `MONITORING_INCOMPLETE` and NEVER reported as "no amendments found".
- **Live Deterministic Rules Active:** 6 verified statutory/order rules matched **20** impacted records in the full production bank.
