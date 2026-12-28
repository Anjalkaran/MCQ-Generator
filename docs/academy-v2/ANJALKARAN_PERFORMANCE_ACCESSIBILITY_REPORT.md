# ANJALKARAN — PERFORMANCE, ACCESSIBILITY & SEO REPORT (E9)

## 1. Measured Page Load & Responsive Layout (`scripts/verify-stage-e-responsive-seo.mjs`)
Executed against production-built `next start` (`Edge Chromium` headless):

| Route | Viewport `390px` Load (ms) | Viewport `1280px` Load (ms) | Overflow (`scrollWidth - clientWidth`) |
|---|---:|---:|---:|
| `/` | 505 ms | 208 ms | `0 px` |
| `/book-request` | 462 ms | 93 ms | `0 px` |
| `/bookstore` | 142 ms | 140 ms | `0 px` |
| `/refund-policy` | 208 ms | 144 ms | `0 px` |

- **Syllabus Availability API (`web:v22`):** Cold `15,833 ms` (`22,900 bytes`), Warm `374 ms` (vs `20+ MB` legacy download).
- **SEO Endpoints:** `/robots.txt` (`200`, disallows `/dashboard/`, `/api/`, `/quiz/`, `/bookstore/checkout`) & `/sitemap.xml` (`200`, public pages only) **PASS**. Staging returns `401` + `X-Robots-Tag: noindex, nofollow, noarchive`.
- **Lighthouse Note:** Full Lighthouse CLI audit was not run separately in this session; measured `domcontentloaded` timings and `H1` / viewport checks are reported directly above.
