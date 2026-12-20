# Anjalkaran Academy 2.0 — Generator & Independent Verification Report

## 1. Architecture Separation
- **Generator:** [`src/lib/reasoning/generators.ts`](../../src/lib/reasoning/generators.ts) — deterministic parametric generators across 10 India Post syllabus topics.
- **Independent Verifier:** [`src/lib/reasoning/independent-verifier.ts`](../../src/lib/reasoning/independent-verifier.ts) — independent geometric/mathematical solver that inspects only the rendered `questionDiagram` / raw parameters, never generator internals.

## 2. Real Defect Caught & Resolved by Independent Verifier
During the initial pilot verification run:
- **Detected Collision (`RSN-PILOT-020`, Paper Folding & Cutting):** A center-quadrant punch at `(25, 25)` was invariant under horizontal reflection `50 - x = 25`, causing Distractor 2 to unfold to the exact same 4-hole pattern `[25,25; 25,75; 75,25; 75,75]` as the correct answer.
- **Verifier Result:** `49/50 PASS (1 failed)` — automatically blocked export and staging seed.
- **Fix Applied:** Shifted punch to asymmetric coordinate `(18, 22)` so all 4 unfolded patterns are 100% visually distinct.
- **Re-Verification Result:** **`50/50 PASS (0 failed)`**.

## 3. Final Pilot Verification Summary
| Check | Result |
|---|---|
| Total Pilot Questions Generated | **50** |
| Independent Solver Exact Match | **50 / 50 PASS** |
| 4 Visually & Textually Distinct Options | **50 / 50 PASS** |
| EN / TA / HI Trilingual Parity (Question, Steps, Explanation, Wrong Analysis) | **50 / 50 PASS** |
| Duplicate Question IDs | **0** |
| Duplicate Geometric/Text Fingerprints | **0** |
| Detailed Row-by-Row Proof Export | [`REASONING_PILOT_ANSWER_VERIFICATION.xlsx`](./REASONING_PILOT_ANSWER_VERIFICATION.xlsx) |

> **Honesty Note:** Automated verification guarantees mathematical, geometric, and schema integrity. Final academic & linguistic sign-off requires human review at the Owner Pilot Acceptance Gate before scaling to ~1,000 questions.
