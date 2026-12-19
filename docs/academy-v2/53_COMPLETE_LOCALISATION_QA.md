# Stage 5 — Complete Tamil & Hindi Localisation QA

- **Translation Dictionary:** `src/lib/i18n/translations.ts`
- **Verified Languages:** English, Tamil (`தமிழ்`), Hindi (`हिन्दी`)

## 1. Approved Tamil Navigation & Core Labels Verified
| English | Approved Tamil Label | Verified Status |
|---|---|---|
| Home / Learn / Practice / Tests / Profile | `முகப்பு` / `பாடங்கள்` / `பயிற்சி` / `தேர்வு` / `கணக்கு` | **PASS** (0px overflow, `clipped=false` at `320px`, `360px`, `390px`, `412px`) |
| Learn by Topic | `தலைப்பு வாரியாகப் படிக்க` | **PASS** (`13_tamil_dashboard_360px.png`, `14_tamil_learn_by_topic.png`) |
| Continue Learning | `தொடர்ந்து படிக்க` | **PASS** |
| Start Learning | `படிக்கத் தொடங்குங்கள்` | **PASS** (`13_tamil_dashboard_360px.png`) |
| Video Classes | `காணொளி வகுப்புகள்` | **PASS** (`13_tamil_dashboard_360px.png`, `15_tamil_topic_bottom_sheet.png`) |
| Study Materials | `பாடக் குறிப்புகள்` | **PASS** (`15_tamil_topic_bottom_sheet.png`) |
| My Mistakes | `எனது தவறுகள்` | **PASS** (`15_tamil_topic_bottom_sheet.png`) |
| Search Topics | `தலைப்புகளைத் தேடுங்கள்` | **PASS** (`14_tamil_learn_by_topic.png`) |
| Quick Actions | `விரைவு அணுகல்` | **PASS** (`12_tamil_dashboard_320px.png`) |
| Part A / Part B | `பகுதி A` / `பகுதி B` | **PASS** (`14_tamil_learn_by_topic.png`) |
| Completed / Coming Soon | `முடிந்தது` / `விரைவில்` | **PASS** |

## 2. Multi-Viewport Tamil Bottom Navigation Matrix
| Viewport | Overflow | Any Clipped Label | Labels Rendered |
|---|---|---|---|
| `320 × 568` | `0px` | `false` | `முகப்பு \| பாடங்கள் \| பயிற்சி \| தேர்வு \| கணக்கு` |
| `360 × 800` | `0px` | `false` | `முகப்பு \| பாடங்கள் \| பயிற்சி \| தேர்வு \| கணக்கு` |
| `390 × 844` | `0px` | `false` | `முகப்பு \| பாடங்கள் \| பயிற்சி \| தேர்வு \| கணக்கு` |
| `412 × 915` | `0px` | `false` | `முகப்பு \| பாடங்கள் \| பயிற்சி \| தேர்வு \| கணக்கு` |

## 3. Homepage & Hindi Coverage
- Public Homepage translated across English (`01_homepage_english.png`), Tamil (`02_homepage_tamil.png`), and Hindi (`03_homepage_hindi.png`).
- Hindi Student Dashboard verified at `390 × 844` (`16_hindi_dashboard_390px.png`) with 2-column Quick Actions (`त्वरित विकल्प`) to prevent label crowding.
- Official postal terminology (`MTS`, `POSB`, `PLI`, `RPLI`, `BODMAS`) preserved without fabricated regulatory translations.
