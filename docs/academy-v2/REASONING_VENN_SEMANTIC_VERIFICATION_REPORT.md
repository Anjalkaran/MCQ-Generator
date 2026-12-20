# Anjalkaran Academy 2.0 — Venn Diagram Semantic Verification Report

## 1. Audited Defects in Previous 50-Question Venn Bank
All 50 Venn questions were audited against strict set-membership logic (distinguishing taxonomic set membership from geographical containment, object/part-whole containment, and measurement units):

| Previous Question | Defect Identified | Corrective Action Taken |
|---|---|---|
| `RSN-V2-0860` (`Seconds, Minutes, Hours`) | Measurement units, not set membership (`Seconds ⊄ Minutes`). | **Removed & Replaced** with strict taxonomic subsets (`Sparrows ⊂ Birds ⊂ Animals`, `Squares ⊂ Rectangles ⊂ Polygons`, `Multiples of 4 ⊂ Even Numbers ⊂ Integers`). |
| `RSN-V2-0869` (`Inspector Posts, Officers, Men`) | Ambiguous official cadre classification & gender overlap (`Inspector Posts ⊂ Officers` vs `all_overlap`). | **Removed & Replaced** with unambiguous independent 3-way overlapping classes (`Graduates, Postal Assistants, Women`, `GDS, Readers, Cyclists`, etc.). |
| `RSN-V2-0884` (`Day, Week, Month`) | Calendar measurement units, not set membership. | **Removed & Replaced** with pure taxonomic subsets (`Tigers ⊂ Mammals ⊂ Vertebrates`). |
| `RSN-V2-0898` (`Women, Mothers, Postal Assistants`) | Previously mapped to `chain_overlap` instead of subset+overlap. | **Fixed Geometry & Topology:** Built dedicated `subset_with_overlap` SVG topology showing `Mothers ⊂ Women` strictly nested, with `Postal Assistants` overlapping BOTH `Mothers` and `Women` (and extending outside `Women` for male PAs). |
| `RSN-V2-0899` (`Fathers, Men, Postmen`) | Previously mapped to `chain_overlap`. | **Fixed** with `subset_with_overlap` (`Fathers ⊂ Men`, `Postmen` overlapping both + outside). |
| `RSN-V2-0900` (`Sisters, Women, Supervisors`) | Previously mapped to `chain_overlap`. | **Fixed** with `subset_with_overlap` (`Sisters ⊂ Women`, `Supervisors` overlapping both + outside). |
| Geographical & Part-Whole Triads (`Chennai/TN/India`, `Book/Shelf/Library`, `Word/Sentence/Paragraph`) | Spatial/part-whole containment rather than set membership. | **Removed & Replaced** across all 10 `nested_3` questions with strict taxonomic/mathematical set-membership chains. |

## 2. Revised 50-Question Venn Distribution (100% Verified)
- `nested_3` (Strict `A ⊂ B ⊂ C` taxonomic/math sets): **10**
- `two_in_one` (`A ⊂ C, B ⊂ C, A ∩ B = ∅` Postal & General): **10**
- `disjoint_3` (Mutually exclusive classes): **10**
- `subset_with_overlap` (`A ⊂ B`, `C` overlapping both `A` and `B` and extending outside `B`): **10**
- `all_overlap` (3 mutually independent overlapping roles/traits): **10**
- Every question carries an explicit `set_logic:` pairwise proof validated by `independent-verifier.ts` (`50/50 PASS`).
