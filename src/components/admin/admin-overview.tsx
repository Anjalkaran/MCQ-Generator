"use client";

import React from 'react';
import {
  Users,
  UserCheck,
  Video,
  FileText,
  GraduationCap,
  ClipboardCheck,
  BarChart3,
  Wallet,
  Settings,
  ChevronRight,
  ListPlus,
  FilePlus2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { cn, checkIsPro } from '@/lib/utils';
import type { UserData, StudyMaterial, Feedback } from '@/lib/types';

export interface LessonSummaryItem {
  id: string;
  title: string;
  status?: string;
  updatedAt?: string;
}

interface AdminOverviewProps {
  users: UserData[];
  lessons: LessonSummaryItem[];
  materials: StudyMaterial[];
  feedback: Feedback[];
  onNavigate: (section: string, options?: { openForm?: boolean; subTab?: string }) => void;
}

export function AdminOverview({
  users,
  lessons,
  materials,
  feedback,
  onNavigate,
}: AdminOverviewProps) {
  const totalStudents = users.length;
  const activeSubscribers = users.filter((u) => checkIsPro(u)).length;

  const publishedVideos = lessons.filter((l) => String(l.status || '').toUpperCase() === 'PUBLISHED').length;
  const draftVideos = lessons.filter((l) => String(l.status || 'DRAFT').toUpperCase() === 'DRAFT').length;

  const publishedMaterials = materials.filter(
    (m: any) => !m.status || String(m.status).toUpperCase() === 'PUBLISHED'
  ).length;
  const draftMaterials = materials.filter(
    (m: any) => String(m.status || '').toUpperCase() === 'DRAFT'
  ).length;

  const pendingFeedbackCount = feedback.length;

  const statCards = [
    {
      label: 'Total Students',
      value: totalStudents,
      sub: `${Math.max(0, totalStudents - activeSubscribers)} Free`,
      icon: Users,
      iconColor: 'text-blue-600',
      onClick: () => onNavigate('users'),
    },
    {
      label: 'Active Subscribers',
      value: activeSubscribers,
      sub: 'Pro & Premium',
      icon: UserCheck,
      iconColor: 'text-[#15803D]',
      onClick: () => onNavigate('subscriptions'),
    },
    {
      label: 'Video Classes',
      value: lessons.length,
      sub: `${publishedVideos} Published • ${draftVideos} Draft`,
      icon: Video,
      iconColor: 'text-[#D62927]',
      onClick: () => onNavigate('video-classes'),
    },
    {
      label: 'Study Materials',
      value: materials.length,
      sub: `${publishedMaterials} Published • ${draftMaterials} Draft`,
      icon: FileText,
      iconColor: 'text-purple-600',
      onClick: () => onNavigate('study-material'),
    },
  ];

  const categories = [
    {
      id: 'students',
      title: 'Students',
      icon: Users,
      badgeBg: 'bg-blue-50 text-blue-600',
      items: [
        { label: 'Student Management', action: () => onNavigate('users') },
        { label: 'Subscriptions', action: () => onNavigate('subscriptions') },
        { label: 'Student Progress', action: () => onNavigate('reports') },
      ],
    },
    {
      id: 'learning-content',
      title: 'Learning Content',
      icon: GraduationCap,
      badgeBg: 'bg-[#FCE8E9] text-[#D62927]',
      items: [
        { label: 'Video Class Management', action: () => onNavigate('video-classes') },
        { label: 'Study Materials', action: () => onNavigate('study-material') },
        { label: 'Syllabus & Topics', action: () => onNavigate('syllabus-topics') },
        { label: 'Bookstore Management', action: () => onNavigate('bookstore') },
        { label: 'Book Interest', action: () => onNavigate('book-interest') },
      ],
    },
    {
      id: 'assessments',
      title: 'Assessments',
      icon: ClipboardCheck,
      badgeBg: 'bg-emerald-50 text-[#15803D]',
      items: [
        { label: 'Question Bank', action: () => onNavigate('question-hub') },
        { label: 'Test Series', action: () => onNavigate('test-series') },
        { label: 'Daily Practice', action: () => onNavigate('daily-tests') },
        { label: 'Reasoning', action: () => onNavigate('reasoning-bank') },
      ],
    },
    {
      id: 'reports',
      title: 'Reports',
      icon: BarChart3,
      badgeBg: 'bg-purple-50 text-purple-600',
      items: [
        { label: 'Student Performance', action: () => onNavigate('reports') },
        { label: 'Leaderboards', action: () => onNavigate('leaderboard') },
        { label: 'Student Feedback', action: () => onNavigate('feedback') },
        { label: 'Question Reports', action: () => onNavigate('analytics') },
      ],
    },
    {
      id: 'payments',
      title: 'Payments',
      icon: Wallet,
      badgeBg: 'bg-amber-50 text-amber-700',
      items: [
        { label: 'Subscription Plans', action: () => onNavigate('subscriptions') },
        { label: 'Payment Transactions', action: () => onNavigate('subscriptions') },
      ],
    },
    {
      id: 'settings',
      title: 'Settings',
      icon: Settings,
      badgeBg: 'bg-slate-100 text-slate-700',
      items: [
        { label: 'Launch & Availability Controls', action: () => onNavigate('launch-controls') },
        { label: 'Storage Management', action: () => onNavigate('settings-storage') },
        { label: 'System Settings', action: () => onNavigate('settings-system') },
        { label: 'Admin Access', action: () => onNavigate('settings-access') },
      ],
    },
  ];

  // Real recent activity from actual Firestore records (no fabricated items)
  const recentActivity = [
    ...lessons.slice(0, 3).map((l) => ({
      id: `vid-${l.id}`,
      kind: 'Video Class',
      title: l.title,
      status: String(l.status || 'DRAFT').toUpperCase(),
      onClick: () => onNavigate('video-classes'),
    })),
    ...materials.slice(0, 2).map((m: any) => ({
      id: `mat-${m.id}`,
      kind: 'Study Material',
      title: m.title || m.fileName || 'Study Material',
      status: String(m.status || 'PUBLISHED').toUpperCase(),
      onClick: () => onNavigate('study-material'),
    })),
  ].slice(0, 5);

  return (
    <div className="space-y-6 pb-8">
      {/* 1. Compact Summary Statistics (Real Firestore Data Only) */}
      <section aria-label="Academy Summary Statistics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {statCards.map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={stat.onClick}
              className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-300 transition-colors flex flex-col justify-between min-h-[112px]"
            >
              <stat.icon className={cn('h-5 w-5', stat.iconColor)} />
              <div className="mt-3">
                <div className="text-2xl font-bold text-[#0F172A] leading-tight">{stat.value}</div>
                <div className="text-sm font-medium text-slate-700 mt-0.5">{stat.label}</div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">{stat.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Prominent Quick Actions (One-Click Upload & Creation) */}
      <section aria-label="Quick Actions" className="space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            data-testid="qa-upload-video"
            onClick={() => onNavigate('video-classes', { openForm: true })}
            className="bg-[#D62927] hover:bg-[#b82220] text-white rounded-xl px-4 py-4 flex flex-col items-center justify-center gap-2 text-center font-semibold text-sm shadow-sm transition-colors min-h-[76px]"
          >
            <Video className="h-5 w-5" />
            <span>Upload Video Class</span>
          </button>

          <button
            type="button"
            data-testid="qa-upload-material"
            onClick={() => onNavigate('study-material', { openForm: true })}
            className="bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-200 rounded-xl px-4 py-4 flex flex-col items-center justify-center gap-2 text-center font-semibold text-sm transition-colors min-h-[76px]"
          >
            <FileText className="h-5 w-5 text-[#D62927]" />
            <span>Upload Study Material</span>
          </button>

          <button
            type="button"
            data-testid="qa-add-questions"
            onClick={() => onNavigate('question-hub')}
            className="bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-200 rounded-xl px-4 py-4 flex flex-col items-center justify-center gap-2 text-center font-semibold text-sm transition-colors min-h-[76px]"
          >
            <ListPlus className="h-5 w-5 text-[#D62927]" />
            <span>Add Questions</span>
          </button>

          <button
            type="button"
            data-testid="qa-create-test"
            onClick={() => onNavigate('test-series')}
            className="bg-white hover:bg-slate-50 text-[#0F172A] border border-slate-200 rounded-xl px-4 py-4 flex flex-col items-center justify-center gap-2 text-center font-semibold text-sm transition-colors min-h-[76px]"
          >
            <FilePlus2 className="h-5 w-5 text-[#D62927]" />
            <span>Create Test</span>
          </button>
        </div>
      </section>

      {/* Actionable Pending Notice (Only shown when real items exist) */}
      {(draftVideos > 0 || pendingFeedbackCount > 0) && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 text-slate-700">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              {draftVideos > 0 && <strong>{draftVideos} draft video {draftVideos === 1 ? 'class' : 'classes'}</strong>}
              {draftVideos > 0 && pendingFeedbackCount > 0 && ' and '}
              {pendingFeedbackCount > 0 && <strong>{pendingFeedbackCount} student feedback {pendingFeedbackCount === 1 ? 'item' : 'items'}</strong>}
              {' '}awaiting review.
            </span>
          </div>
          <div className="flex gap-2">
            {draftVideos > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('video-classes')}
                className="text-xs font-semibold text-[#D62927] hover:underline"
              >
                Review Drafts
              </button>
            )}
            {pendingFeedbackCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('feedback')}
                className="text-xs font-semibold text-[#0F172A] hover:underline"
              >
                View Feedback
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Manage Academy — 6 Equal-Height Primary Categories */}
      <section aria-label="Manage Academy" className="space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">Manage Academy</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center shrink-0', cat.badgeBg)}>
                  <cat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A]">{cat.title}</h3>
              </div>

              <div className="divide-y divide-slate-100 flex-1 mt-1">
                {cat.items.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="w-full py-2.5 px-1 flex items-center justify-between text-sm text-slate-700 hover:text-[#0F172A] hover:bg-slate-50 rounded-md transition-colors text-left"
                  >
                    <span className="font-medium">{item.label}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Recent Activity (Real Firestore Records Only) */}
      <section aria-label="Recent Activity" className="space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">Recent Activity</h2>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {recentActivity.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No recent video classes or study materials recorded yet. Use Quick Actions above to upload your first lesson.
            </div>
          ) : (
            recentActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.kind}</p>
                  </div>
                </div>
                <span
                  className={cn(
                    'text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0',
                    item.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-[#15803D]'
                      : item.status === 'ARCHIVED'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {item.status}
                </span>
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
