# Anjalkaran Academy 2.0 — Programmatic SVG Rendering Standard

## 1. Design Principles
- **Zero Static Raster Images:** Completely eliminates blurry base64 PNG uploads (`263` legacy records) in favour of deterministic, crisp, resolution-independent inline React SVGs (`src/lib/reasoning/svg-renderer.tsx`).
- **Mobile-First Legibility:** Every SVG uses explicit `viewBox`, `width="100%"`, `height="auto"`, high-contrast stroke weights (`2px–2.8px`), and accessible Anjalkaran Academy palette:
  - Primary Ink: `#0F172A` (Dark Navy)
  - Accent / Highlight Marker: `#D62927` (Academy Red)
  - Solution / Verified Highlight: `#15803D` (Success Green)
  - Surface / Grid Lines: `#FFFFFF`, `#F8FAFC`, `#CBD5E1`

## 2. Supported Programmatic Diagram Types (`SvgDiagramSpec`)
1. `glyph_tile` — Asymmetric geometric glyphs (`arrow`, `L_hook`, `flag`, `tri_dot`, `half_circle`) with exact rotation (`angleDeg`), lateral/vertical reflection (`flipX`, `flipY`), and corner reference markers (`TL/TR/BL/BR`).
2. `rotation_series` — 4-frame horizontal pictorial series with `?` slot and green highlighted solution frame.
3. `mirror_prompt` — Source figure + vertical dashed `MN` mirror line or horizontal blue water line + reflected solution preview.
4. `paper_fold` — 3-step fold/punch diagram + unfolded square sheet with punched holes and optional dashed crease lines.
5. `figure_matrix` — 3×3 matrix with shape/count/fill invariants and highlighted bottom-right solution cell.
6. `matrix_cell` — Individual matrix option tile for 2×2 pictorial options.
7. `figure_counting` — Subdivided triangles & `n×n` square grids with numbered green solution overlay.
8. `dice_pair` — 3D isometric 6-faced dice pair with crisp face labels and opposite-face solution highlight.
9. `venn_option` — 5 canonical set-theory topologies (`nested_3`, `disjoint_3`, `two_in_one`, `chain_overlap`, `all_overlap`) with labeled solution overlay.
10. `direction_route` — Auto-scaled 2D compass vector path with `N/E/S/W` indicator, `Start/End` pins, and green dashed Pythagorean hypotenuse resultant.
11. `number_series_solution` — Horizontal term boxes with top difference arcs (`+3, +5, +7...`) and green highlighted answer box.
