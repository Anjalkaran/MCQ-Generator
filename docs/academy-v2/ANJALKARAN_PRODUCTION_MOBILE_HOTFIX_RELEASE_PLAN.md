# ANJALKARAN — PRODUCTION MOBILE HOTFIX RELEASE PLAN (C1)

**Status:** **STOPPED AT C1 PRODUCTION HOTFIX APPROVAL GATE** (Not deployed).  
**Isolated Hotfix Branch:** `hotfix/book-interest-mobile` at commit **`a84de857`** (branched from `release/book-request-prod` `78371b69`).

---

## 1. Exact Changed Files (`a84de857` vs `78371b69`)
1. `src/components/admin/book-interest-management.tsx` — Constrained root (`w-full min-w-0 max-w-full overflow-x-hidden`), responsive CSV buttons (`flex-col sm:flex-row`, `w-full sm:w-auto`), contained horizontal table scroll (`w-full overflow-x-auto`), responsive filter bar & customer cards (`break-words`).
2. `src/components/social-links-sidebar.tsx` — Returns `null` on `/dashboard/admin*` and `/book-request*` and uses `hidden md:flex` on other routes so the fixed "Follow Us" strip never overlaps admin tables, CSV buttons, or mobile viewports.

- **Bundled Academy 2.0 Code:** None (`0` files).
- **Security Rules Modified:** None (`firestore.rules` `7a272bd7-6d19-477c-8d64-fc6a217f1ce8` and `storage.rules` `d42d5055-0ac2-4644-b54e-751ce16fe9cb` preserved untouched).
- **Production Release Branch Build Note:** `release/book-request-prod` (`78371b69`) passes `npm run build` (`exit 0`, with `ignoreBuildErrors: true` in its `next.config.js`), while `npx tsc --noEmit` on that branch has `75` lines of pre-existing errors resolved separately on `stage-a/stabilisation` / `stage-c/academy-integration`.

## 2. Deployment & Rollback Plan (Execute Only After Owner Approval)
- **Deploy:** `git push origin hotfix/book-interest-mobile` → `npx firebase apphosting:rollouts:create anjalkaran-new --git-branch hotfix/book-interest-mobile --project quizwiz-be479 --force`.
- **Rollback:** `npx firebase apphosting:rollouts:create anjalkaran-new --git-commit 78371b699c949b22f6ec7be0784df9a2e9c878e4 --project quizwiz-be479 --force`.
