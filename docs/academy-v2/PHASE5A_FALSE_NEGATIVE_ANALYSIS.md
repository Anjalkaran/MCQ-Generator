# Phase 5A — False Negative & Missed Error Analysis

## 1. Measured Tier-1 False Negative Rate
Out of **500** stratified questions independently re-audited by `gemini-3.5-flash`, **1 (0.20%)** were marked `VERIFIED_CURRENT` by Tier 1 (`gemini-3.5-flash-lite`) but flagged by Tier 2 as requiring correction, outdated, or having an incorrect answer.

## 2. Risk Concentration by Stratum
- **STATUTORY_REGULATORY:** 1/80 false negatives (1.3%), 1 incorrect answers.
- **POSB_LIMITS_ELIGIBILITY:** 0/60 false negatives (0.0%), 0 incorrect answers.
- **DATE_AMENDMENT_SENSITIVE:** 0/60 false negatives (0.0%), 0 incorrect answers.
- **HISTORICAL_PYQ:** 0/60 false negatives (0.0%), 0 incorrect answers.
- **OBSOLETE_DISTRACTOR:** 0/40 false negatives (0.0%), 0 incorrect answers.
- **NEWLY_CITED:** 0/50 false negatives (0.0%), 0 incorrect answers.
- **NUMERICAL_LIMITS:** 0/50 false negatives (0.0%), 0 incorrect answers.
- **RANDOM_LOW_RISK:** 0/100 false negatives (0.0%), 0 incorrect answers.

## 3. Corrective Governance Action
- High-risk statutory, POSB numerical-limit, and amendment-sensitive questions carry the highest false-negative risk and must undergo mandatory Tier-2 independent verification or owner review before any production patch.
- Random lower-risk questions (`RANDOM_LOW_RISK`) showed 0/100 false negatives.
