"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, CheckSquare, ClipboardList, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboard } from '@/context/dashboard-context';
import { t } from '@/lib/i18n/translations';

const NAV_ITEMS = [
  {
    key: 'nav.home',
    href: '/dashboard',
    icon: Home,
    match: (p: string) => p === '/dashboard' || p.startsWith('/dashboard/courses'),
  },
  {
    key: 'nav.learn',
    href: '/dashboard/syllabus',
    icon: BookOpen,
    match: (p: string) =>
      p.startsWith('/dashboard/syllabus') ||
      p.startsWith('/dashboard/video-classes') ||
      p.startsWith('/dashboard/study-material') ||
      p.startsWith('/dashboard/amendments') ||
      p.startsWith('/dashboard/pyq') ||
      p.startsWith('/dashboard/bookmarks'),
  },
  {
    key: 'nav.practice',
    href: '/dashboard/practice',
    icon: CheckSquare,
    match: (p: string) =>
      p.startsWith('/dashboard/practice') ||
      p.startsWith('/dashboard/topic-wise-mcq') ||
      p.startsWith('/dashboard/mistakes') ||
      p.startsWith('/dashboard/q-and-a'),
  },
  {
    key: 'nav.tests',
    href: '/dashboard/tests',
    icon: ClipboardList,
    match: (p: string) =>
      p.startsWith('/dashboard/tests') ||
      p.startsWith('/dashboard/daily-test') ||
      p.startsWith('/dashboard/weekly-test') ||
      p.startsWith('/dashboard/mock-test') ||
      p.startsWith('/dashboard/live-mock-test') ||
      p.startsWith('/dashboard/history'),
  },
  {
    key: 'nav.profile',
    href: '/dashboard/profile',
    icon: User,
    match: (p: string) =>
      p.startsWith('/dashboard/profile') ||
      p.startsWith('/dashboard/upgrade') ||
      p.startsWith('/dashboard/study-planner') ||
      p.startsWith('/dashboard/performance') ||
      p.startsWith('/dashboard/leaderboard') ||
      p.startsWith('/dashboard/feedback') ||
      p.startsWith('/dashboard/admin'),
  },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const { hideBottomNav, preferredLanguage } = useDashboard();

  // Automatically hide during focused/full-screen experiences
  const autoHidden =
    pathname.startsWith('/quiz/') ||
    pathname.startsWith('/dashboard/read-material/');

  if (hideBottomNav || autoHidden) {
    return null;
  }

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 pb-safe shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 min-h-[48px] px-0.5 text-[11px] sm:text-xs font-medium transition-colors',
                isActive
                  ? 'text-[#D62927] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <span
                className={cn(
                  'flex items-center justify-center w-9 h-7 rounded-full transition-colors',
                  isActive ? 'bg-[#FCE8E9]' : 'bg-transparent'
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="leading-tight whitespace-nowrap">{t(preferredLanguage, item.key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
