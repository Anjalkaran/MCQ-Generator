# Anjalkaran Academy 2.0 — Admin Reasoning Integration Report

## 1. Simplified Admin Dashboard Placement
Per the approved 6-category Admin Dashboard architecture, Reasoning V2 management is integrated directly inside:
- **Admin → Assessments → Question Bank → `Reasoning` Tab** (`/dashboard/admin?section=question-hub`), alongside `Topic MCQ Bank`, `Custom Question Bank`, and `AI Audit & Updates`.
- The existing deep link `/dashboard/admin?section=reasoning-bank` is also preserved and routes directly to the upgraded `ReasoningBankManagement` component.
- Zero duplicate standalone admin pages were introduced.

## 2. Upgraded Admin Capabilities (`src/components/admin/reasoning-bank-management.tsx`)
- **Live `reasoningV2` Firestore Binding:** Displays real counts for Total Reasoning V2 Bank (`50`), Published (`50`), Pictorial SVG (`33`), and Archived Legacy Image Bank (`263`, read-only).
- **Search & Filters:** Filter by ID/text, Topic (10 India Post topics), and Publication Status (`PUBLISHED` / `DRAFT` / `ARCHIVED`).
- **Live SVG Preview Modal:** Inspect any question in English, Tamil, or Hindi with its rendered `questionDiagram`, 2×2 pictorial `options`, annotated `solutionDiagram`, `independentProof`, and `sourceReference`.
- **One-Click Publish / Archive Toggle:** Updates `reasoningV2/{id}` status directly in Firestore (enforced by Admin-only `firestore.rules.v2.draft`).

## 3. Security Rules (`firestore.rules.v2.draft`)
- Deployed to `anjalkaran-staging`: `reasoningV2` allows `read` for signed-in students and `write` strictly for authorized administrators (`isAdmin()`).
