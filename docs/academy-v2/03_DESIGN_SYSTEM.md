# 03 — Mobile-First Design System & 04 — Mobile Navigation

## Locked Brand Palette (`src/app/globals.css`, `tailwind.config.ts`)
- **Primary Red:** `#D62927` (`--primary: 1 69% 50%`) — primary actions, active nav, brand highlights.
- **Dark Navy:** `#0F172A` — primary text, Continue Learning card, high-contrast headers.
- **White:** `#FFFFFF` — learning cards, sheets, navigation chrome.
- **Light Background:** `#F8FAFC` — page canvas for comfortable long study sessions.
- **Golden Yellow:** `#E8B529` — selective premium badges only.
- **Light Red:** `#FCE8E9` — soft active pills & icon containers.
- **Success Green:** `#15803D` — completed states, accuracy, verified badges.

## Typography & Accessibility
- **Fonts (`src/app/layout.tsx`):** `Inter` (`--font-sans`), `Noto Sans Tamil` (`--font-tamil`), `Noto Sans Devanagari` (`--font-hindi`).
- **Base font:** `16px` (`line-height: 1.6`).
- **Touch targets:** Minimum `48 × 48px` on interactive rows and buttons.
- **Zoom & Motion:** Removed `maximumScale: 1, userScalable: false`; added `:focus-visible` outlines and `@media (prefers-reduced-motion: reduce)`.
- **Safe Areas:** `viewportFit: 'cover'`, `.pb-safe`, `.pt-safe`.

## Navigation Structure
- **Mobile Bottom Nav (5 tabs):** `Home` (`/dashboard`), `Learn` (`/dashboard/syllabus`), `Practice` (`/dashboard/practice`), `Tests` (`/dashboard/tests`), `Profile` (`/dashboard/profile`).
- **Desktop Sidebar (6 items):** `Home`, `Learn`, `Practice`, `Tests`, `Progress` (`/dashboard/performance`), `Profile`.
- **Auto-Hide Rules:** Bottom nav hides on `/quiz/*`, `/dashboard/read-material/*`, and when `hideBottomNav === true` (expanded video playback).
- **Removed Distractions:** Floating `SocialLinksSidebar` removed from dashboard learning screens; WhatsApp & YouTube links moved to footer/support.
