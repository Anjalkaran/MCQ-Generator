# Anjalkaran Academy 2.0 — Full 1,000-Question Reasoning Bank Generation Plan

> **Gated Execution:** Generation of the full ~1,000-question bank is **ON HOLD** until explicit Owner Acceptance of the 50-question trilingual pilot.

## 1. Proposed Target Distribution (~1,000 Verified Trilingual Questions)
Aligned to India Post Directorate Syllabus (`F. No. 17-08/2018-SPN-I` PA/SA Paper I Part B + IP LDCE + Group B):

| Topic | Format | Pilot (Current) | Full Bank Target | Exam Focus |
|---|---|---:|---:|---|
| Figure Series (Rotation, Shift, Multi-Element) | `PICTORIAL_2X2` | 7 | 140 | PA/SA, IP |
| Mirror Images (Figures, Clocks, Alphanumeric) | `PICTORIAL_2X2` | 6 | 110 | PA/SA, IP |
| Water Images (Figures & Alphanumeric) | `PICTORIAL_2X2` | 6 | 100 | PA/SA, IP |
| Paper Folding & Cutting (Quad, Half, Diagonal) | `PICTORIAL_2X2` | 5 | 100 | PA/SA, IP |
| Figure Matrix & Pattern Completion | `PICTORIAL_2X2` | 5 | 110 | PA/SA, IP |
| Embedded Figures & Non-Verbal Analogy/Odd-One-Out | `PICTORIAL_2X2` | — | 100 | PA/SA |
| Cubes & Dice (1-Common, 2-Common, Open Nets) | `DIAGRAM_TEXT_OPTIONS` | 4 | 90 | PA/SA, IP |
| Figure Counting (Triangles, Squares, Rectangles) | `DIAGRAM_TEXT_OPTIONS` | 3 | 60 | PA/SA, IP |
| Venn Diagrams (Postal & General Sets) | `PICTORIAL_2X2` | 4 | 70 | PA/SA, IP |
| Direction & Distance (2D Routes & Shadows) | `TEXT_WITH_VISUAL_SOLUTION` | 5 | 60 | PA/SA, IP, Group B |
| Number & Letter Series | `TEXT_WITH_VISUAL_SOLUTION` | 5 | 60 | PA/SA, IP, Group B |
| **Total** | **100% EN / TA / HI** | **50** | **1,000** | **3,000 Language Variants** |

## 2. Quality Gates for Full-Bank Scaling
1. **100% Independent Solver Pass:** Zero questions admitted unless `independent-verifier.ts` confirms unique answer and 4 visually distinct options.
2. **Global Duplicate Guard:** Canonical geometric + normalized text fingerprint check across all 1,000 questions (`0` duplicates allowed).
3. **Batch Staging Import & Review:** Import in 200-question batches to `anjalkaran-staging/reasoningV2` as `DRAFT` → Admin SVG preview → Publish.
4. **Production Cutover Gate:** Requires separate explicit owner authorization before migrating `reasoningV2` to `quizwiz-be479`.
