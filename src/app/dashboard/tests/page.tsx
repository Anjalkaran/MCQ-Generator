"use client";

import React from 'react';
import Link from 'next/link';
import {
  Clock,
  Calendar,
  FileCheck,
  Archive,
  BookOpen,
  History,
  ChevronRight,
  Radio,
} from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';

export default function TestsHubPage() {
  const { userData, dailyTests, weeklyTests } = useDashboard();
  const examCat = userData?.examCategory || 'MTS';

  const testCards = [
    {
      title: 'Daily Test',
      description: `${dailyTests.length > 0 ? `${dailyTests.length} tests available` : 'Short daily timed assessment'} for consistent preparation.`,
      href: '/dashboard/daily-test',
      icon: Clock,
      badge: 'Daily',
      accent: 'bg-[#FCE8E9] text-[#D62927]',
    },
    {
      title: 'Weekly Test',
      description: `${weeklyTests.length > 0 ? `${weeklyTests.length} weekly tests available` : 'Weekly full-revision test'} covering key topics.`,
      href: '/dashboard/weekly-test',
      icon: Calendar,
      accent: 'bg-blue-50 text-blue-700',
    },
    {
      title: 'Full Mock Test',
      description: `Complete ${examCat} examination simulation with countdown timer.`,
      href: '/dashboard/mock-test',
      icon: FileCheck,
      badge: 'Exam Pattern',
      accent: 'bg-emerald-50 text-[#15803D]',
    },
    {
      title: 'Previous-Year Papers',
      description: 'Attempt official circle-wise previous-year question papers.',
      href: '/dashboard/pyq',
      icon: Archive,
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Live Mock Test',
      description: 'Scheduled all-India postal departmental mock tests.',
      href: '/dashboard/live-mock-test',
      icon: Radio,
      accent: 'bg-rose-50 text-rose-700',
    },
    {
      title: 'Chapter Test',
      description: 'Select any syllabus chapter and take a focused chapter test.',
      href: '/dashboard/syllabus',
      icon: BookOpen,
      accent: 'bg-slate-100 text-[#0F172A]',
    },
    {
      title: 'Exam History',
      description: 'Review past scores, accuracy, and detailed answer keys.',
      href: '/dashboard/history',
      icon: History,
      accent: 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Tests & Exams</h1>
        <p className="text-sm text-slate-600">
          Timed examinations and history for <span className="font-semibold text-[#0F172A]">{examCat}</span>.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {testCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              href={item.href}
              className="flex items-center gap-4 p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 transition-colors min-h-[76px]"
            >
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-[#0F172A]">{item.title}</h2>
                  {item.badge && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FCE8E9] text-[#D62927]">
                      {item.badge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">{item.description}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
