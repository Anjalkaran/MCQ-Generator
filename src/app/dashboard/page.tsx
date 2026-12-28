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
import { checkIsPro, normalizeDate, getMembershipSummary, formatReadableDate } from '@/lib/utils';
import { getExamHistoryForUser, getUserPlanner } from '@/lib/firestore';
import { t } from '@/lib/i18n/translations';
import { CompactRankSummary } from '@/components/leaderboard/compact-rank-summary';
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
  const membership = getMembershipSummary(userData as any, examCat);
  const isPro = membership.hasTestSeriesAccess;
  const validUntil = membership.validUntil;

  const quickActions = [
    { label: t(preferredLanguage, 'qa.videoClasses'), href: '/dashboard/video-classes', icon: Video, color: 'bg-[#FCE8E9] text-[#D62927]' },
    { label: t(preferredLanguage, 'qa.learnByTopic'), href: '/dashboard/syllabus', icon: BookOpen, color: 'bg-blue-50 text-blue-700' },
    { label: t(preferredLanguage, 'qa.practice'), href: '/dashboard/practice', icon: CheckSquare, color: 'bg-emerald-50 text-[#15803D]' },
    { label: t(preferredLanguage, 'qa.tests'), href: '/dashboard/tests', icon: FileCheck, color: 'bg-amber-50 text-amber-700' },
    { label: t(preferredLanguage, 'qa.studyNotes'), href: '/dashboard/study-material', icon: FileText, color: 'bg-slate-100 text-[#0F172A]' },
    { label: t(preferredLanguage, 'qa.myMistakes'), href: '/dashboard/mistakes', icon: AlertCircle, color: 'bg-rose-50 text-rose-700' },
  ];

  // Use 3 columns for concise English labels; 2 columns for longer Tamil/Hindi translations
  const quickActionGridClass =
    preferredLanguage === 'English' ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5';

  return (
    <div className="space-y-4">
      {/* 1. Compact Greeting & Examination */}
      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">
              {t(preferredLanguage, 'dash.hello')}, {userData.name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {t(preferredLanguage, 'dash.examination')}: <span className="font-semibold text-[#0F172A]">{examCat}</span>
            </p>
          </div>
        </div>

        {/* 2. Compact Membership Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="text-slate-500">{t(preferredLanguage, 'dash.membership')}:</span>
            <span
              className={
                membership.tier === 'premium'
                  ? 'font-bold text-amber-800'
                  : membership.tier === 'pro'
                  ? 'font-bold text-[#15803D]'
                  : membership.tier === 'expired'
                  ? 'font-bold text-[#D62927]'
                  : 'font-semibold text-slate-700'
              }
            >
              {membership.label}
            </span>
            {validUntil && (
              <span className="text-xs text-slate-500">
                • {membership.isExpired ? 'Expired' : t(preferredLanguage, 'dash.validUntil')} {formatReadableDate(validUntil)}
              </span>
            )}
          </div>

          {!isPro && (
            <Link
              href="/dashboard/upgrade"
              className="inline-flex items-center gap-1 text-xs font-bold text-white bg-[#D62927] hover:bg-[#b8201e] px-3 py-1.5 rounded-lg shrink-0"
            >
              <Crown className="h-3.5 w-3.5 text-[#E8B529]" />
              {membership.isExpired ? t(preferredLanguage, 'dash.renewToContinue') : t(preferredLanguage, 'dash.upgrade')}
            </Link>
          )}
        </div>
      </section>

      {/* 3. CONTINUE LEARNING (Compact Card) */}
      <section aria-label="Continue Learning">
        {continueItem ? (
          <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 border-l-4 border-l-[#D62927] space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-[#D62927]">
                  {t(preferredLanguage, 'dash.continueLearning')}
                </p>
                <h2 className="text-base font-bold text-[#0F172A] leading-snug break-words">
                  {continueItem.title}
                </h2>
                <p className="text-xs text-slate-600">
                  {continueItem.subjectName} • {continueItem.language}
                </p>
              </div>
              <Button
                asChild
                size="sm"
                className="min-h-[40px] px-4 bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-lg shrink-0"
              >
                <Link href={continueItem.href}>
                  <Play className="h-3.5 w-3.5 mr-1.5 fill-current" />
                  {t(preferredLanguage, 'dash.resumeLearning')}
                </Link>
              </Button>
            </div>

            {typeof continueItem.progressPct === 'number' && continueItem.progressPct > 0 && (
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15803D]"
                    style={{ width: `${Math.min(100, continueItem.progressPct)}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-slate-600">{continueItem.progressPct}%</span>
              </div>
            )}
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 border-l-4 border-l-[#D62927] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-[#D62927]">
                {t(preferredLanguage, 'dash.startPrep')}
              </p>
              <h2 className="text-base font-bold text-[#0F172A] leading-snug">
                {examCat} — {t(preferredLanguage, 'qa.learnByTopic')}
              </h2>
            </div>
            <Button
              asChild
              className="w-full sm:w-auto min-h-[44px] px-5 bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-xl shrink-0"
            >
              <Link href="/dashboard/syllabus">
                {t(preferredLanguage, 'dash.startLearning')}
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
        )}
      </section>

      {/* 4. QUICK ACTIONS (Above Daily Challenge) */}
      <section className="space-y-2">
        <h2 className="text-sm font-bold text-[#0F172A]">{t(preferredLanguage, 'dash.quickActions')}</h2>
        <div className={quickActionGridClass}>
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className={
                  preferredLanguage === 'English'
                    ? 'flex flex-col items-center justify-center text-center gap-1.5 p-3 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 min-h-[78px] transition-colors'
                    : 'flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 min-h-[56px] transition-colors'
                }
              >
                <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${action.color}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-tight">
                  {action.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. TODAY'S LEARNING TARGET */}
      <section className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4 text-[#D62927]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F172A]">{t(preferredLanguage, 'dash.todaysTarget')}</h2>
          </div>
          <Link
            href="/dashboard/study-planner"
            className="text-xs font-semibold text-[#D62927] hover:underline"
          >
            {planner ? t(preferredLanguage, 'dash.openPlanner') : t(preferredLanguage, 'dash.createPlan')}
          </Link>
        </div>

        {loadingExtras ? (
          <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
        ) : todaysPlanDay && todaysPlanDay.topics.length > 0 ? (
          <ul className="space-y-1.5">
            {todaysPlanDay.topics.slice(0, 3).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-slate-100 text-sm"
              >
                <span className={item.completed ? 'line-through text-slate-400' : 'font-medium text-[#0F172A]'}>
                  {item.name}
                </span>
                <span
                  className={
                    item.completed
                      ? 'text-xs font-semibold text-[#15803D]'
                      : 'text-xs font-medium text-slate-500'
                  }
                >
                  {item.completed ? t(preferredLanguage, 'status.completed') : t(preferredLanguage, 'status.pending')}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-[#F8FAFC]">
            <p className="text-xs sm:text-sm text-slate-600">
              {t(preferredLanguage, 'dash.plannerPrompt')}
            </p>
            <Button asChild size="sm" className="min-h-[40px] bg-[#0F172A] hover:bg-slate-800 shrink-0">
              <Link href="/dashboard/study-planner">{t(preferredLanguage, 'dash.createPlan')}</Link>
            </Button>
          </div>
        )}
      </section>

      {/* 6. DAILY 15-MINUTE CHALLENGE */}
      <section className="p-3.5 sm:p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#FCE8E9] text-[#D62927] flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">{t(preferredLanguage, 'dash.dailyChallenge')}</h2>
            <p className="text-xs sm:text-sm text-slate-600">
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

      <CompactRankSummary />
    </div>
  );
}
