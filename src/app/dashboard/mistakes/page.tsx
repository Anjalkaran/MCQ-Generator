"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  MessageSquare,
  Calendar,
  BookOpen,
  Loader2,
  Filter,
} from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';
import { getExamHistoryForUser } from '@/lib/firestore';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const REVISION_INTERVALS = [1, 3, 7, 15, 30];

interface MistakeSummary {
  id: string;
  topicId: string;
  topicTitle: string;
  attemptDate: string;
  incorrectCount: number;
  totalQuestions: number;
  score: number;
  mastered: boolean;
  intervalStep: number;
  nextRevisionLabel: string;
}

function MistakesContent() {
  const { user, isLoading } = useDashboard();
  const searchParams = useSearchParams();
  const topicFilter = searchParams.get('topic') || '';

  const [items, setItems] = useState<MistakeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'unresolved' | 'mastered' | 'all'>('unresolved');
  const [query, setQuery] = useState(topicFilter);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user?.uid) {
        setLoading(false);
        return;
      }
      try {
        const history = await getExamHistoryForUser(user.uid);
        if (!active) return;

        let masteredMap: Record<string, { mastered: boolean; intervalStep: number }> = {};
        try {
          masteredMap = JSON.parse(localStorage.getItem('anjalkaran_mistakes_state') || '{}');
        } catch {
          masteredMap = {};
        }

        const derived: MistakeSummary[] = history
          .filter((h) => (h.totalQuestions || 0) > (h.score || 0))
          .map((h) => {
            const state = masteredMap[h.id] || { mastered: false, intervalStep: 0 };
            const days = REVISION_INTERVALS[Math.min(state.intervalStep, REVISION_INTERVALS.length - 1)];
            const taken = h.takenAt ? new Date(h.takenAt) : new Date();
            const nextRev = new Date(taken.getTime() + days * 24 * 60 * 60 * 1000);
            return {
              id: h.id,
              topicId: h.topicId,
              topicTitle: h.topicTitle || h.topicId || 'Practice Session',
              attemptDate: taken.toLocaleDateString('en-IN'),
              incorrectCount: Math.max(0, (h.totalQuestions || 0) - (h.score || 0)),
              totalQuestions: h.totalQuestions || 0,
              score: h.score || 0,
              mastered: state.mastered,
              intervalStep: state.intervalStep,
              nextRevisionLabel: `${days}-day cycle (${nextRev.toLocaleDateString('en-IN')})`,
            };
          });

        setItems(derived);
      } catch (e) {
        console.error('Failed to load mistake history:', e);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const toggleMastered = (id: string) => {
    setItems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== id) return item;
        const mastered = !item.mastered;
        const intervalStep = mastered
          ? Math.min(item.intervalStep + 1, REVISION_INTERVALS.length - 1)
          : 0;
        return { ...item, mastered, intervalStep };
      });
      try {
        const map: Record<string, { mastered: boolean; intervalStep: number }> = {};
        next.forEach((i) => {
          map[i.id] = { mastered: i.mastered, intervalStep: i.intervalStep };
        });
        localStorage.setItem('anjalkaran_mistakes_state', JSON.stringify(map));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filterMode === 'unresolved' && item.mastered) return false;
      if (filterMode === 'mastered' && !item.mastered) return false;
      if (query.trim() && !item.topicTitle.toLowerCase().includes(query.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [items, filterMode, query]);

  if (isLoading || loading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">My Mistake Book</h1>
        <p className="text-sm text-slate-600">
          Review incorrect answers with spaced revision (1, 3, 7, 15, 30 days). Historical records are always preserved.
        </p>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'unresolved', label: `Needs Revision (${items.filter((i) => !i.mastered).length})` },
            { id: 'mastered', label: `Mastered (${items.filter((i) => i.mastered).length})` },
            { id: 'all', label: `All (${items.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterMode(tab.id)}
            className={cn(
              'min-h-[40px] px-3.5 rounded-lg text-sm font-semibold border transition-colors',
              filterMode === tab.id
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="relative">
        <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter mistakes by topic..."
          className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-white border border-slate-200 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-[#0F172A]">
            {items.length === 0 ? 'No mistakes recorded yet' : 'No matching items in this filter'}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Whenever you miss a question in topic practice or mock exams, it automatically appears here for structured revision.
          </p>
          <Button asChild className="bg-[#D62927] hover:bg-[#b8201e] min-h-[44px] rounded-xl">
            <Link href="/dashboard/syllabus">Practise a Topic</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'text-xs font-semibold px-2.5 py-0.5 rounded',
                        item.mastered
                          ? 'bg-emerald-50 text-[#15803D]'
                          : 'bg-[#FCE8E9] text-[#D62927]'
                      )}
                    >
                      {item.mastered ? 'Mastered' : `${item.incorrectCount} incorrect`}
                    </span>
                    <span className="text-xs text-slate-500">Attempted {item.attemptDate}</span>
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">{item.topicTitle}</h2>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Score: {item.score}/{item.totalQuestions} • Next revision: {item.nextRevisionLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <Button asChild variant="outline" size="sm" className="min-h-[40px] rounded-lg">
                  <Link href="/dashboard/history">
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    Review Answers
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="min-h-[40px] rounded-lg">
                  <Link href={`/dashboard/q-and-a?topic=${encodeURIComponent(item.topicTitle)}`}>
                    <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                    Ask AI Doubt
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="min-h-[40px] rounded-lg">
                  <Link href="/dashboard/syllabus">
                    <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                    Study Topic
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={item.mastered ? 'outline' : 'default'}
                  onClick={() => toggleMastered(item.id)}
                  className={cn(
                    'min-h-[40px] rounded-lg ml-auto',
                    !item.mastered && 'bg-[#15803D] hover:bg-[#15803D]/90 text-white'
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                  {item.mastered ? 'Re-open for Revision' : 'Mark Mastered'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MistakesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-64 w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
        </div>
      }
    >
      <MistakesContent />
    </React.Suspense>
  );
}
