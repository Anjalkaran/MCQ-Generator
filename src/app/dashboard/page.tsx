"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Video,
  BookOpen,
  CheckSquare,
  FileCheck,
  FileText,
  AlertCircle,
  ChevronRight,
  Clock,
  CalendarCheck,
  Sparkles,
  Crown,
  Scale,
  Archive,
  Play,
  Loader2,
} from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';
import { Button } from '@/components/ui/button';
import { checkIsPro, normalizeDate } from '@/lib/utils';
import { getExamHistoryForUser, getUserPlanner } from '@/lib/firestore';
import { t } from '@/lib/i18n/translations';
import type { MCQHistory, UserPlanner } from '@/lib/types';

interface LastOpenedLearning {
  type: 'topic' | 'video';
  id: string;
  title: string;
  subjectName?: string;
  language?: string;
  progressPct?: number;
  href: string;
}

export default function DashboardPage() {
  const { user, userData, isLoading, preferredLanguage } = useDashboard();
  const [history, setHistory] = useState<MCQHistory[]>([]);
  const [planner, setPlanner] = useState<UserPlanner | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(true);
  const [continueItem, setContinueItem] = useState<LastOpenedLearning | null>(null);

  useEffect(() => {
    // Load Continue Learning pointer from localStorage (video progress or last opened topic)
    try {
      const lastVideo = JSON.parse(localStorage.getItem('anjalkaran_last_video') || 'null');
      const lastTopic = JSON.parse(localStorage.getItem('anjalkaran_last_topic') || 'null');

      if (lastVideo && (!lastTopic || (lastVideo.updatedAt || 0) >= (lastTopic.openedAt || 0))) {
        setContinueItem({
          type: 'video',
          id: lastVideo.videoId,
          title: lastVideo.title,
          subjectName: lastVideo.subjectName || 'Video Class',
          language: lastVideo.language || preferredLanguage,
          progressPct: lastVideo.progressPct || 0,
          href: `/dashboard/video-classes?video=${encodeURIComponent(lastVideo.videoId)}`,
        });
      } else if (lastTopic && lastTopic.topicName) {
        setContinueItem({
          type: 'topic',
          id: lastTopic.topicId,
          title: lastTopic.topicName,
          subjectName: lastTopic.subjectName || userData?.examCategory || 'MTS',
          language: lastTopic.language || preferredLanguage,
          href: `/dashboard/syllabus`,
        });
      } else {
        setContinueItem(null);
      }
    } catch {
      setContinueItem(null);
    }
  }, [preferredLanguage, userData?.examCategory]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user?.uid) {
        setLoadingExtras(false);
        return;
      }
      try {
        const [examHist, userPlan] = await Promise.all([
          getExamHistoryForUser(user.uid),
          getUserPlanner(user.uid),
        ]);
        if (!active) return;
        setHistory(examHist || []);
        setPlanner(userPlan || null);
      } catch (e) {
        console.error('Dashboard extras fetch error:', e);
      } finally {
        if (active) setLoadingExtras(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const progressStats = useMemo(() => {
    if (!history.length) return { attempts: 0, avgAccuracy: 0, totalAnswered: 0 };
    let totalScore = 0;
    let totalQ = 0;
    history.forEach((h) => {
      totalScore += h.score || 0;
      totalQ += h.totalQuestions || 0;
    });
    return {
      attempts: history.length,
      avgAccuracy: totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0,
      totalAnswered: totalQ,
    };
  }, [history]);

  const todaysPlanDay = useMemo(() => {
    if (!planner?.days?.length) return null;
    return planner.days.find((d) => d.dayNumber === (planner.currentDay || 1)) || planner.days[0];
  }, [planner]);

  if (isLoading) {
    return (
      <div className="flex h-[50vh] w-full items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
      </div>
    );
  }

  if (!user || !userData) {
    return (
      <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-3">
        <h1 className="text-xl font-bold text-[#0F172A]">Sign in required</h1>
        <p className="text-sm text-slate-600">Please log in to view your Anjalkaran Academy dashboard.</p>
        <Button asChild className="bg-[#D62927] hover:bg-[#b8201e]">
          <Link href="/auth/login">Go to Login</Link>
        </Button>
      </div>
    );
  }

  const examCat = userData.examCategory || 'MTS';
  const isPro = checkIsPro(userData, examCat);
  const validUntil = normalizeDate(userData.proValidUntil);

  const quickActions = [
    { label: t(preferredLanguage, 'qa.videoClasses'), href: '/dashboard/video-classes', icon: Video, color: 'bg-[#FCE8E9] text-[#D62927]' },
    { label: t(preferredLanguage, 'qa.learnByTopic'), href: '/dashboard/syllabus', icon: BookOpen, color: 'bg-blue-50 text-blue-700' },
    { label: t(preferredLanguage, 'qa.practiceMcqs'), href: '/dashboard/practice', icon: CheckSquare, color: 'bg-emerald-50 text-[#15803D]' },
    { label: t(preferredLanguage, 'qa.mockTest'), href: '/dashboard/mock-test', icon: FileCheck, color: 'bg-amber-50 text-amber-700' },
    { label: t(preferredLanguage, 'qa.studyMaterial'), href: '/dashboard/study-material', icon: FileText, color: 'bg-slate-100 text-[#0F172A]' },
    { label: t(preferredLanguage, 'qa.myMistakes'), href: '/dashboard/mistakes', icon: AlertCircle, color: 'bg-rose-50 text-rose-700' },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Greeting & Clear Exam vs Membership Status Bar */}
      <section className="space-y-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            {t(preferredLanguage, 'dash.hello')}, {userData.name?.split(' ')[0] || 'Student'}
          </h1>
          <p className="text-sm text-slate-600">
            {t(preferredLanguage, 'dash.readyPrefix')} {examCat} {t(preferredLanguage, 'dash.readySuffix')}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div>
              <span className="text-slate-500">{t(preferredLanguage, 'dash.examination')}: </span>
              <span className="font-bold text-[#0F172A]">{examCat}</span>
            </div>
            <div>
              <span className="text-slate-500">{t(preferredLanguage, 'dash.membership')}: </span>
              <span className={isPro ? 'font-bold text-[#15803D]' : 'font-semibold text-slate-700'}>
                {isPro ? 'Pro' : 'Free'}
              </span>
              {isPro && validUntil && (
                <span className="text-xs text-slate-500 ml-1.5">
                  ({t(preferredLanguage, 'dash.validUntil')} {validUntil.toLocaleDateString('en-IN')})
                </span>
              )}
            </div>
          </div>

          {!isPro && (
            <Link
              href="/dashboard/upgrade"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] bg-[#E8B529]/25 hover:bg-[#E8B529]/40 px-3 py-1.5 rounded-lg"
            >
              <Crown className="h-3.5 w-3.5 text-[#b48400]" />
              {t(preferredLanguage, 'dash.upgrade')}
            </Link>
          )}
        </div>
      </section>

      {/* 1. CONTINUE LEARNING (Primary Action Card) */}
      <section aria-label="Continue Learning">
        {continueItem ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0F172A] text-white space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#E8B529]">
                  {t(preferredLanguage, 'dash.continueLearning')}
                </p>
                <h2 className="text-lg sm:text-xl font-bold leading-snug break-words">
                  {continueItem.title}
                </h2>
                <p className="text-xs text-slate-300">
                  {continueItem.subjectName} • {continueItem.language}
                </p>
              </div>
            </div>

            {typeof continueItem.progressPct === 'number' && continueItem.progressPct > 0 && (
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E8B529]"
                    style={{ width: `${Math.min(100, continueItem.progressPct)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-300">{continueItem.progressPct}%</p>
              </div>
            )}

            <Button
              asChild
              className="w-full sm:w-auto min-h-[48px] px-6 bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-xl"
            >
              <Link href={continueItem.href}>
                <Play className="h-4 w-4 mr-2 fill-current" />
                {t(preferredLanguage, 'dash.resumeLearning')}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-[#0F172A] text-white space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#E8B529]">
              {t(preferredLanguage, 'dash.startPrep')}
            </p>
            <h2 className="text-lg sm:text-xl font-bold leading-snug">
              {examCat} — {t(preferredLanguage, 'qa.learnByTopic')}
            </h2>
            <p className="text-sm text-slate-300">
              {t(preferredLanguage, 'video.subtitle')}
            </p>
            <Button
              asChild
              className="w-full sm:w-auto min-h-[48px] px-6 bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-xl"
            >
              <Link href="/dashboard/syllabus">
                {t(preferredLanguage, 'dash.startLearning')}
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
        )}
      </section>

      {/* 2. DAILY 15-MINUTE CHALLENGE (Built for Working Postal Employees) */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-[#FCE8E9] text-[#D62927] flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">{t(preferredLanguage, 'dash.dailyChallenge')}</h2>
            <p className="text-sm text-slate-600">
              {t(preferredLanguage, 'dash.dailyChallengeDesc')}
            </p>
          </div>
        </div>
        <Button
          asChild
          variant="outline"
          className="min-h-[44px] border-[#D62927] text-[#D62927] hover:bg-[#FCE8E9] font-semibold rounded-xl shrink-0"
        >
          <Link href="/dashboard/daily-challenge">
            {t(preferredLanguage, 'dash.start15Min')}
          </Link>
        </Button>
      </section>

      {/* 3. QUICK ACTIONS (6 Essential Shortcuts) */}
      <section className="space-y-2.5">
        <h2 className="text-base font-bold text-[#0F172A]">{t(preferredLanguage, 'dash.quickActions')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                href={action.href}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 min-h-[60px] transition-colors"
              >
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${action.color}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-semibold text-[#0F172A] leading-tight">
                  {action.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. TODAY'S STUDY PLAN */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-[#D62927]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F172A]">Today&apos;s Study Plan</h2>
          </div>
          <Link
            href="/dashboard/study-planner"
            className="text-sm font-semibold text-[#D62927] hover:underline"
          >
            {planner ? 'Open Planner' : 'Create Plan'}
          </Link>
        </div>

        {loadingExtras ? (
          <div className="h-14 rounded-lg bg-slate-100 animate-pulse" />
        ) : todaysPlanDay && todaysPlanDay.topics.length > 0 ? (
          <ul className="space-y-2">
            {todaysPlanDay.topics.slice(0, 3).map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#F8FAFC] border border-slate-100 text-sm"
              >
                <span className={t.completed ? 'line-through text-slate-400' : 'font-medium text-[#0F172A]'}>
                  {t.name}
                </span>
                <span
                  className={
                    t.completed
                      ? 'text-xs font-semibold text-[#15803D]'
                      : 'text-xs font-medium text-slate-500'
                  }
                >
                  {t.completed ? 'Done' : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FAFC]">
            <p className="text-sm text-slate-600">
              Set your target exam date and daily study time (15 min – 3 hrs) for a realistic daily schedule.
            </p>
            <Button asChild size="sm" className="min-h-[40px] bg-[#0F172A] hover:bg-slate-800 shrink-0">
              <Link href="/dashboard/study-planner">Set Up Plan</Link>
            </Button>
          </div>
        )}
      </section>

      {/* 5. COURSE PROGRESS (Actual Verified Metrics Only) */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">Your Progress</h2>
          <Link href="/dashboard/performance" className="text-sm font-semibold text-[#D62927] hover:underline">
            View Details
          </Link>
        </div>

        {progressStats.attempts > 0 ? (
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100">
              <p className="text-xl font-bold text-[#0F172A]">{progressStats.attempts}</p>
              <p className="text-xs text-slate-600 mt-0.5">Tests Taken</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100">
              <p className="text-xl font-bold text-[#15803D]">{progressStats.avgAccuracy}%</p>
              <p className="text-xs text-slate-600 mt-0.5">Avg. Accuracy</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100">
              <p className="text-xl font-bold text-[#0F172A]">{progressStats.totalAnswered}</p>
              <p className="text-xs text-slate-600 mt-0.5">Questions Practised</p>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-[#F8FAFC] text-sm text-slate-600 flex items-center justify-between gap-3">
            <span>No practice tests completed yet. Take your first short quiz to track accuracy.</span>
            <Link href="/dashboard/syllabus" className="font-semibold text-[#D62927] shrink-0">
              Start
            </Link>
          </div>
        )}
      </section>

      {/* 6. LATEST UPDATES & REVISION CENTRES */}
      <section className="grid sm:grid-cols-2 gap-3">
        <Link
          href="/dashboard/amendments"
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 flex items-center gap-3"
        >
          <div className="h-10 w-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Scale className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-[#0F172A]">Latest Amendments</h3>
            <p className="text-xs text-slate-600">Old Rule vs New Rule postal updates</p>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
        </Link>

        <Link
          href="/dashboard/pyq"
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 flex items-center gap-3"
        >
          <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Archive className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-[#0F172A]">Previous-Year Questions</h3>
            <p className="text-xs text-slate-600">Verified circle-wise exam papers</p>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
        </Link>
      </section>
    </div>
  );
}
