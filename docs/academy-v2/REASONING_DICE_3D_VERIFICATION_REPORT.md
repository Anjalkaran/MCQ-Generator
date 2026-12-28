# Anjalkaran Academy 2.0 — 3D Cube & Open Net Verification Report

## 1. Wording Correction (Custom-Numbered Cubes)
- **Previous Defect:** 36 isometric cube questions used the phrase `"standard six-faced die"` even when opposite faces did not sum to 7 (e.g., 4 opposite 2).
- **Correction:** Replaced phrasing across all 40 isometric cube questions with:
  - **EN:** `"Two views of the same cube, with its six faces numbered 1 to 6, are shown below. Which number lies on the face opposite to X?"`
  - **TA:** `"1 முதல் 6 வரை எண்கள் இடப்பட்ட ஒரே கனசதுரத்தின் இரண்டு தோற்றங்கள் கீழே காட்டப்பட்டுள்ளன..."`
  - **HI:** `"1 से 6 तक अंकित एक ही घन के दो दृश्य नीचे दिखाए गए हैं..."`
- **Hard Guard Added:** `independent-verifier.ts` now automatically **REJECTS** any question containing `"standard six-faced die"` unless every opposite face pair sums to 7!

## 2. Exhaustive 24-Orientation 3D Cube Rotation Group Verification (`SO(3)`)
Implemented `solveDicePair3D()` in [`src/lib/reasoning/independent-verifier.ts`](../../src/lib/reasoning/independent-verifier.ts):
1. Fixes View 1 (`die1 = [top, left, right]`) onto the canonical right-handed 3D frame `(+Z, +X, +Y)`.
2. Enumerates all `3! = 6` valid assignments of the remaining 3 face numbers to `(-Z, -X, -Y)`.
3. For each candidate 3D cube, tests all **24 proper 3D rigid rotations** (`CUBE_24_ORIENTATIONS`, excluding mirror reflections) to verify whether View 2 (`die2`) physically appears on that cube.
4. Confirms `validCubeCount > 0` AND that the face opposite to `queryFace` is **100% uniquely determined** across every valid cube!

## 3. True 3D Folding Simulation for Open Cube Nets
Implemented `foldOpenCrossNet3D()` in `independent-verifier.ts`:
- Folds each square of the 2D cross net by `90°` along its shared edge in 3D unit-normal vector space `((0,1,0), (-1,0,0), (0,0,1), (1,0,0), (0,-1,0), (0,0,-1))`.
- Computes opposite faces strictly by checking vector antiparallelism `n1 + n2 === (0, 0, 0)`.

## 4. Verification Result
- **40 / 40** Isometric 3D Cube Pair questions: **PASS** (rigid 24-orientation verified, unique opposite proven).
- **40 / 40** Unfolded Open Cube Net questions: **PASS** (3D normal-vector folding verified).
- **Total Cubes & Dice Verified:** **80 / 80 PASS**.
