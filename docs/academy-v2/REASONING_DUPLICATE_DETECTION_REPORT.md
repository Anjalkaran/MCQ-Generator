# Anjalkaran Academy 2.0 — Duplicate Detection & Symmetry Collision Report

## 1. Canonical Fingerprinting Method
Implemented in [`src/lib/reasoning/independent-verifier.ts`](../../src/lib/reasoning/independent-verifier.ts):
- **Question-Level Fingerprint:** `topic | question.en | canonicalSpecKey(questionDiagram) | sorted(optionFingerprints)`.
- **Option-Level Geometric Canonicalisation:**
  - `glyph_tile`: normalizes angle modulo `360°`, `flipX`, `flipY`, and `dotCorner`.
  - `paper_fold`: normalizes all unfolded hole coordinates `(round(x), round(y))` and sorts lexicographically so symmetric reflections that yield identical physical hole layouts are immediately flagged as collisions.
  - `matrix_cell`: canonicalizes `shape`, `count`, `fill`.
  - `venn_option`: canonicalizes set-theory topology key.
  - Text/Numeric options: trimmed lowercase normalization.

## 2. Pilot Audit Results (50 Questions)
| Metric | Result |
|---|---:|
| Total Questions Scanned | **50** |
| Duplicate Question IDs | **0** |
| Duplicate Question Fingerprints | **0** |
| Option Symmetry Collisions Caught During Generation | **1 (`RSN-PILOT-020`) — Fixed & Re-verified** |
| Remaining Option Collisions in Final Pilot | **0** |
| Verified Distinct Options Across All 50 Questions | **200 / 200 (100%)** |
