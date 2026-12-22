# Trilingual Translation Pilot Plan (100 Representative Questions)

## 1. Pilot Scope & Authorization Gate
- **Status:** **PREPARED — AWAITING OWNER AUTHORISATION** (Zero paid translation calls executed).
- **Selected Dataset:** \`docs/academy-v2/TRILINGUAL_PILOT_100_SELECTION.json\` (**100** representative canonical questions).
- **Domain Coverage:**
  - Postal Knowledge: **15**
  - Statutory Provisions: **15**
  - POSB & Small Savings: **12**
  - PLI & RPLI: **10**
  - Service Rules (CCS / GDS): **12**
  - General Awareness: **12**
  - Basic Arithmetic: **12**
  - Historical PYQs: **12**

## 2. Execution & Quality Standard
- Uses `src/lib/mcq-audit/execution-standard.ts` (`fetchWithAbort`, `ModelCircuitBreaker`, `BudgetMonitor`, max 3 retries, resumable checkpoints).
- Dual-stage measurement upon authorization:
  1. **Translation (`EN → TA` & `EN → HI`)** preserving exact numerical values, units (`₹`, `%`, `km`), statutory terms, and option parity.
  2. **Verification Pass** measuring input/output tokens, cost, language parity, numerical parity, and official terminology accuracy.
`;
