# ANJALKARAN — H4 LIVE BROWSER & PRODUCTION UAT REPORT

**Date:** 28 December 2026
**Live Revision:** `anjalkaran-new-build-2026-12-28-003` (`296b4066`)

---

## 1. Live Production HTTP & Security Verification (Post-Activation)

| Endpoint | Expected | Observed |
|---|---|---|
| `https://anjalkaran.in/` | `200` | **HTTP 200** (`44,886 bytes`) |
| `https://anjalkaran.in/book-request` | `200` | **HTTP 200** (`20,948 bytes`) |
| `https://anjalkaran.in/bookstore` | `200` (`COMING_SOON` gated) | **HTTP 200** (`22,763 bytes`) |
| `https://anjalkaran.in/refund-policy` | `200` | **HTTP 200** (`29,835 bytes`) |
| `https://anjalkaran.in/privacy` | `200` | **HTTP 200** (`36,388 bytes`) |
| `https://anjalkaran.in/support` | `200` | **HTTP 200** (`41,113 bytes`) |
| `https://anjalkaran.in/robots.txt` | `200` | **HTTP 200** (`264 bytes`) |
| `https://anjalkaran.in/sitemap.xml` | `200` | **HTTP 200** (`1,205 bytes`) |
| `https://anjalkaran.in/api/launch-controls` | `200` | **HTTP 200** (`341 bytes`) |
| `https://anjalkaran.in/api/cutover/pilot-status` (unauth) | `401` | **HTTP 401** |
| `https://anjalkaran.in/api/video/playback-token` (`pilot-a-ep001`, unauth) | `401` | **HTTP 401** |

---

## 2. Ordinary Non-Pilot Student & Isolated Browser Verification

- **Owner-Assisted Normal Chrome Sign-In (`subasrishanmugasundaram@gmail.com`):** Google Sign-In PASS, Student Dashboard PASS, Admin Access Denial PASS, `A-EP001` & `B-MATH-EP002` Pilot Restriction PASS.
- **10-Minute Video Renewal Test:** **`DEFERRED_TO_CLASSROOM_ACTIVATION_GATE`** per H4.1.
