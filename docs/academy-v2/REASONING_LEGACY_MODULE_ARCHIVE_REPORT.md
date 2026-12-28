# Anjalkaran Academy 2.0 — Legacy Reasoning Module Archive Report

## 1. Executive Summary
The legacy image-based Reasoning Module (`reasoningBank`) has been **audited, inventoried, and archived from active staging practice and new test generation**. Production (`quizwiz-be479`) remains **100% untouched** and zero historical student attempts, bookmarks, or records were deleted.

## 2. Read-Only Production Inventory (`reasoningBank`)
Audited from the authorised read-only export (`scratch/mcq-audit/prod-mcq-export.json`):

| Metric | Verified Count |
|---|---:|
| Total Legacy Records in `reasoningBank` | **263** |
| Records Embedded as Base64 PNG (`data:image/png;base64,...`) | **263 (100%)** |
| Clean Structured Text/SVG Records | **0 (0%)** |
| Orphaned Records with Raw Firestore IDs as Topic Names | **36** |

### Topic Breakdown of Legacy 263 Records
| Legacy Topic Name | Count |
|---|---:|
| Cubes and Dice | 30 |
| Dot Situation | 25 |
| Image Analysis | 25 |
| Figure Matrix | 25 |
| Pattern Completion | 25 |
| Paper Cutting | 25 |
| Mirror Images | 24 |
| Paper Folding | 24 |
| Embedded Images | 24 |
| Raw Firestore Document IDs (Orphaned Topic References) | 36 |
| **Total** | **263** |

## 3. Codebase Dependency Inventory
- `src/lib/firestore.ts` (legacy `getReasoningQuestions` / `deleteReasoningQuestion`) — preserved for backward compatibility with historical attempts.
- `src/lib/firestore-admin.ts` (legacy admin read helper) — preserved read-only.
- `src/lib/types.ts` (`ReasoningQuestion` legacy interface) — preserved so historical attempt rendering never breaks.
- `src/app/dashboard/reasoning-test/page.tsx` — **replaced** in staging (`academy-v2`) with the new structured Reasoning V2 Practice Studio reading from `reasoningV2`.
- `src/components/admin/reasoning-bank-management.tsx` — **upgraded** to manage `reasoningV2` while displaying an explicit read-only archive notice for the 263 legacy records.

## 4. Production Preservation Guarantee
- Zero writes or deletes executed against `quizwiz-be479`.
- Legacy `reasoningBank` collection remains intact in production for historical exam attempt display until explicit owner cutover approval.
