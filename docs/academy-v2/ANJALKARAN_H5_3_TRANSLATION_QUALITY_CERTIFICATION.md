# ANJALKARAN — STAGE H5.3 TRANSLATION QUALITY CERTIFICATION

**Date:** 29 December 2026 (IST)
**Branch:** `stage-h5/content-readiness`

---

## 1. Automated Quality Gates Enforced on Every Translated Item

1. **Postal Terminology Consistency:** `formatGlossaryPromptBlock()` (`src/lib/mcq-audit/terminology-glossary.ts`) enforced in every prompt.
2. **Unicode Script Purity & Validation:** `validateTranslatedVariant()` & `checkScriptPurity()` (`src/lib/mcq-audit/trilingual-validator.ts`) reject unintended cross-script characters (Bengali/Telugu/Kannada leaks) and malformed option arrays/answer indexes before checkpointing.
3. **Resumable Checkpoint & Deduplication:** `1,207` verified keys in `scratch/mcq-audit/controlled-completion-checkpoint.json` are never re-billed on resume.
4. **Remaining Quota-Halted Items:** `1,007` retryable items paused at `HTTP 429`/`503` (English fallback active in UI).
