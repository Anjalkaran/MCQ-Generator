"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Clock, BookOpen, CheckSquare, AlertCircle, CheckCircle2, Play, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDashboard } from '@/context/dashboard-context';
import { cn } from '@/lib/utils';

interface ChallengeProgress {
  dateKey: string;
  step1Concept: boolean;
  step2Mcqs: boolean;
  step3Mistakes: boolean;
}

function getTodayISTKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export default function DailyChallengePage() {
  const { userData } = useDashboard();
  const examCat = userData?.examCategory || 'MTS';
  const todayKey = getTodayISTKey();

  const [progress, setProgress] = useState<ChallengeProgress>({
    dateKey: todayKey,
    step1Concept: false,
    step2Mcqs: false,
    step3Mistakes: false,
  });

  useEffect(() => {
    try {
      const saved: ChallengeProgress | null = JSON.parse(
        localStorage.getItem('anjalkaran_daily_15min') || 'null'
      );
      if (saved && saved.dateKey === todayKey) {
        setProgress(saved);
      }
    } catch {
      // Ignore
    }
  }, [todayKey]);

  const toggleStep = (key: 'step1Concept' | 'step2Mcqs' | 'step3Mistakes') => {
    setProgress((prev) => {
      const next = { ...prev, dateKey: todayKey, [key]: !prev[key] };
      try {
        localStorage.setItem('anjalkaran_daily_15min', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const completedCount = [progress.step1Concept, progress.step2Mcqs, progress.step3Mistakes].filter(
    Boolean
  ).length;

  const blocks = [
    {
      key: 'step1Concept' as const,
      minutes: '5 Minutes',
      title: '1. Learn One Concept',
      description: 'Read one short syllabus note or watch a quick concept clip.',
      href: '/dashboard/syllabus',
      cta: 'Open Learn by Topic',
      icon: BookOpen,
      done: progress.step1Concept,
    },
    {
      key: 'step2Mcqs' as const,
      minutes: '5 Minutes',
      title: '2. Practise 10 MCQs',
      description: 'Attempt a quick 10-question practice set for today.',
      href: '/dashboard/daily-test',
      cta: 'Open Daily Test',
      icon: CheckSquare,
      done: progress.step2Mcqs,
    },
    {
      key: 'step3Mistakes' as const,
      minutes: '5 Minutes',
      title: '3. Revise Previous Mistakes',
      description: 'Revisit 3–5 questions you previously answered incorrectly.',
      href: '/dashboard/mistakes',
      cta: 'Open My Mistakes',
      icon: AlertCircle,
      done: progress.step3Mistakes,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#D62927] uppercase tracking-wide">
          Designed for Working Postal Employees • {examCat}
        </p>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Daily 15-Minute Challenge
        </h1>
        <p className="text-sm text-slate-600">
          Complete all three 5-minute blocks at your own pace. Pause anytime and resume during your next break.
        </p>
      </div>

      {/* Progress Bar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-[#0F172A] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#D62927]" />
            Today&apos;s Session ({todayKey})
          </span>
          <span className="text-[#15803D]">{completedCount} / 3 Completed</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#15803D] transition-all"
            style={{ width: `${Math.round((completedCount / 3) * 100)}%` }}
          />
        </div>
      </div>

      {/* 3 Structured 5-Minute Blocks */}
      <div className="space-y-3">
        {blocks.map((block) => {
          const Icon = block.icon;
          return (
            <div
              key={block.key}
              className={cn(
                'p-4 rounded-xl bg-white border transition-colors space-y-3',
                block.done ? 'border-[#15803D]/40 bg-emerald-50/30' : 'border-slate-200'
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      'h-10 w-10 rounded-lg flex items-center justify-center shrink-0',
                      block.done
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#FCE8E9] text-[#D62927]'
                    )}
                  >
                    {block.done ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500">{block.minutes}</span>
                    <h2 className="text-base font-bold text-[#0F172A]">{block.title}</h2>
                    <p className="text-sm text-slate-600 mt-0.5">{block.description}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button asChild className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
                  <Link href={block.href}>
                    <Play className="h-4 w-4 mr-1.5 fill-current" />
                    {block.cta}
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toggleStep(block.key)}
                  className="min-h-[44px] rounded-xl font-semibold"
                >
                  {block.done ? 'Completed ✓' : 'Mark Done'}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
