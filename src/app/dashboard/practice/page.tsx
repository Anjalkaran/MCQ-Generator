"use client";

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Zap,
  AlertCircle,
  Bookmark,
  Target,
  SlidersHorizontal,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';

const PRACTICE_MODES = [
  {
    title: 'Topic-wise MCQs',
    description: 'Practise questions organised by syllabus subject and topic.',
    href: '/dashboard/syllabus',
    icon: BookOpen,
    badge: 'Recommended',
    accent: 'bg-[#FCE8E9] text-[#D62927]',
  },
  {
    title: 'My Mistakes',
    description: 'Revise questions you previously answered incorrectly.',
    href: '/dashboard/mistakes',
    icon: AlertCircle,
    badge: 'Smart Revision',
    accent: 'bg-amber-50 text-amber-700',
  },
  {
    title: 'Quick Practice',
    description: 'Short 10-question practice sets for work breaks.',
    href: '/dashboard/topic-wise-mcq',
    icon: Zap,
    accent: 'bg-blue-50 text-blue-700',
  },
  {
    title: 'Saved Questions',
    description: 'Review questions you bookmarked during practice and exams.',
    href: '/dashboard/bookmarks',
    icon: Bookmark,
    accent: 'bg-emerald-50 text-[#15803D]',
  },
  {
    title: 'Weak Topics',
    description: 'Identify low-accuracy topics and improve your score.',
    href: '/dashboard/performance',
    icon: Target,
    accent: 'bg-slate-100 text-[#0F172A]',
  },
  {
    title: 'AI Doubt Clarification',
    description: 'Ask doubts in English, Tamil, or Hindi with exam-focused explanations.',
    href: '/dashboard/q-and-a',
    icon: MessageSquare,
    accent: 'bg-purple-50 text-purple-700',
  },
  {
    title: 'General Awareness & Arithmetic',
    description: 'Dedicated practice generators for Part B sections.',
    href: '/dashboard/general-awareness-test',
    icon: SlidersHorizontal,
    accent: 'bg-slate-100 text-slate-700',
  },
];

export default function PracticeHubPage() {
  const { userData } = useDashboard();
  const examCat = userData?.examCategory || 'MTS';

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Practice</h1>
        <p className="text-sm text-slate-600">
          Build accuracy for <span className="font-semibold text-[#0F172A]">{examCat}</span> with focused MCQ sessions.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PRACTICE_MODES.map((mode) => {
          const Icon = mode.icon;
          return (
            <Link
              key={mode.title}
              href={mode.href}
              className="flex items-center gap-4 p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 transition-colors min-h-[76px]"
            >
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${mode.accent}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-[#0F172A]">{mode.title}</h2>
                  {mode.badge && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FCE8E9] text-[#D62927]">
                      {mode.badge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">{mode.description}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
