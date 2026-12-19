# Stage 5 — Examination Mode Verification (Practice vs Formal Mock Exam)

- **Component:** `src/components/mcq/mcq-client.tsx`
- **Audit Defect Resolved:** Stage 4 PDF page 41 showed a correct answer & explanation disclosed while the exam timer was running.

## Strict Mode Separation Verified
| Capability | Practice Mode (`isMockTest: false`) | Formal Mock Exam (`isMockTest: true`) | Evidence |
|---|---|---|---|
| Mode Badge | `Practice Mode` (green) | `Formal Mock Exam` (navy) | `25_practice_mode_immediate_feedback.png`, `26_formal_mock_exam_no_answer_leak.png` |
| Immediate Answer Highlight / Explanation | **Permitted** | **STRICTLY BLOCKED** until final submission | `26_formal_mock_exam_no_answer_leak.png` (forbidden assertions passed: no `View Explanation`, no `View Solution`, no solution text) |
| Change Selected Answer | Locked after reveal | **Allowed freely** before submit | Verified in `capture-stage5-visuals.mjs` (selected opt 2 → changed to opt 1) |
| Mark for Review & Clear Response | N/A | **Enabled** | `27_formal_mock_navigator.png` |
| Question Navigator | Available | **Available** (answered / marked / current states) | `27_formal_mock_navigator.png` |
| Timer & Header Layout | Clean `Question X of Y` | `59:59` timer inside viewport, no wrapping | `26_formal_mock_exam_no_answer_leak.png` |
| Exit & Submit Confirmation | Direct finish | `beforeunload` warning + `Submit Exam` → `Confirm Submit` dialog | `27b_formal_mock_results.png` |
| Results Release | Immediate | Revealed **only after confirmed submission** | `27b_formal_mock_results.png` |
