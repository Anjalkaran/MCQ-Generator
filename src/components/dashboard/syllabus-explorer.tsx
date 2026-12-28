"use client";

import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Search,
  ChevronRight,
  ArrowLeft,
  X,
  BookOpen,
  Clock,
  FileText,
  PlayCircle,
  Video,
  History,
} from 'lucide-react';
import {
  MTS_BLUEPRINT,
  POSTMAN_BLUEPRINT,
  PA_BLUEPRINT,
  IP_BLUEPRINT,
  GROUPB_BLUEPRINT,
} from '@/lib/exam-blueprints';
import { cn, checkIsPro } from '@/lib/utils';
import { hasExamVideoAccess, hasExamPremiumPdfAccess } from '@/lib/subscriptions/entitlements';
import {
  countPublishedMcqsInDocs,
  resolveTopicStatusBadge,
  type TopicResourceCounts,
} from '@/lib/syllabus/topic-availability';
import { TopicHubModal, type AlternativeTopicSuggestion } from './topic-hub-modal';
import { useDashboard } from '@/context/dashboard-context';
import { t } from '@/lib/i18n/translations';
import { getExamHistoryForUser } from '@/lib/firestore';
import {
  buildSearchTokens,
  matchesSyllabusQuery,
  matchVideosForTopic,
  pluralize,
  type FlattenedSyllabusTopic,
} from '@/lib/syllabus-search';

interface SyllabusExplorerProps {
  examCategory: string;
  isAdmin?: boolean;
}

interface SelectedSubjectRef {
  partIdx: number;
  sectionIdx: number;
}

const RECENT_SEARCHES_KEY = 'anjalkaran_recent_topic_searches';

export function SyllabusExplorer({ examCategory }: SyllabusExplorerProps) {
  const {
    user,
    userData,
    studyMaterials,
    syllabusMCQs,
    videoClasses,
    lessons,
    syllabi,
    preferredLanguage,
    isLoading: isDashboardLoading,
  } = useDashboard();

  // Lightweight server-side availability summary (prevents 20MB client Firestore timeouts from showing "Coming Soon")
  const [availData, setAvailData] = useState<{
    byTopicId: Record<string, { mcqCount: number; notesCount: number; videoCount: number; pyqCount: number }>;
    byTopicName: Record<string, { mcqCount: number; notesCount: number; videoCount: number; pyqCount: number }>;
  } | null>(null);
  const [availLoading, setAvailLoading] = useState(true);
  const [availError, setAvailError] = useState(false);

  const loadAvailability = async () => {
    setAvailLoading(true);
    setAvailError(false);
    try {
      const tok = user ? await user.getIdToken().catch(() => null) : null;
      const res = await fetch('/api/syllabus/availability', {
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setAvailData({ byTopicId: json.byTopicId || {}, byTopicName: json.byTopicName || {} });
    } catch {
      setAvailError(true);
    } finally {
      setAvailLoading(false);
    }
  };

  useEffect(() => {
    loadAvailability();
  }, [user?.uid]);

  // Level 1 Part filter (All | Part A | Part B)
  const [partFilter, setPartFilter] = useState<'all' | 'partA' | 'partB'>('all');

  // Level 2 state (null = Level 1 Subject Selection)
  const [selectedSubject, setSelectedSubject] = useState<SelectedSubjectRef | null>(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [subjectQuery, setSubjectQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [completedTopicIds, setCompletedTopicIds] = useState<Set<string>>(new Set());
  const [inProgressTopicIds, setInProgressTopicIds] = useState<Set<string>>(new Set());
  const [lastOpenedTopic, setLastOpenedTopic] = useState<{
    topicId: string;
    topicName: string;
    subjectName: string;
  } | null>(null);

  // Level 3 state (Topic Learning Centre bottom sheet)
  const [activeTopic, setActiveTopic] = useState<{
    id: string;
    name: string;
    subjectName: string;
    subTopics: string[];
  } | null>(null);

  // Scroll restoration ref
  const level1ScrollY = useRef<number>(0);

  // Reset subject selection when examCategory changes
  useEffect(() => {
    setSelectedSubject(null);
    setGlobalQuery('');
    setSubjectQuery('');
  }, [examCategory]);

  // Load recent searches & last opened topic
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
      if (Array.isArray(saved)) setRecentSearches(saved.slice(0, 5));

      const last = JSON.parse(localStorage.getItem('anjalkaran_last_topic') || 'null');
      if (last && last.examCategory === examCategory && last.topicId && last.topicName) {
        setLastOpenedTopic({
          topicId: last.topicId,
          topicName: last.topicName,
          subjectName: last.subjectName || '',
        });
      } else {
        setLastOpenedTopic(null);
      }
    } catch {
      // Ignore storage errors
    }
  }, [examCategory, activeTopic]);

  // Load user's actual topic attempt history for accurate progress indicators
  useEffect(() => {
    let active = true;
    const loadProgress = async () => {
      if (!user?.uid) return;
      try {
        const history = await getExamHistoryForUser(user.uid);
        if (!active) return;
        const completed = new Set<string>();
        const inProgress = new Set<string>();
        history.forEach((h) => {
          if (!h.topicId) return;
          const pct = h.totalQuestions > 0 ? (h.score / h.totalQuestions) * 100 : 0;
          if (pct >= 70) completed.add(h.topicId);
          else inProgress.add(h.topicId);
        });
        setCompletedTopicIds(completed);
        setInProgressTopicIds(inProgress);
      } catch {
        // Non-blocking
      }
    };
    loadProgress();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Build dynamic blueprint from Firestore + defaults
  const blueprint = useMemo(() => {
    const map: Record<string, any> = {
      MTS: MTS_BLUEPRINT,
      POSTMAN: POSTMAN_BLUEPRINT,
      PA: PA_BLUEPRINT,
      IP: IP_BLUEPRINT,
      'GROUP B': GROUPB_BLUEPRINT,
    };

    syllabi.forEach((s) => {
      if (s.id && map[s.id]) {
        const base = map[s.id];
        const dynamic = JSON.parse(JSON.stringify(s));
        if (dynamic.parts && base.parts) {
          dynamic.parts.forEach((part: any, pIdx: number) => {
            const basePart = base.parts[pIdx];
            if (basePart && part.sections && basePart.sections) {
              part.sections.forEach((sec: any, sIdx: number) => {
                const baseSec = basePart.sections[sIdx];
                if (baseSec && sec.topics && baseSec.topics) {
                  sec.topics.forEach((topic: any) => {
                    const baseTopic = baseSec.topics.find(
                      (bt: any) => bt.id === topic.id || bt.name === topic.name
                    );
                    if (baseTopic?.subTopics && (!topic.subTopics || topic.subTopics.length === 0)) {
                      topic.subTopics = baseTopic.subTopics;
                    }
                  });
                }
              });
            }
          });
        }
        map[s.id] = dynamic;
      } else if (s.id) {
        map[s.id] = s;
      }
    });

    return map[examCategory];
  }, [examCategory, syllabi]);

  // Pre-compute resource counts per topic (independently across MCQs, Videos, Notes, PYQs, Reasoning, Descriptive)
  const getTopicResources = useMemo(() => {
    return (topicId: string, topicName: string, subTopics: string[] = []): TopicResourceCounts => {
      const targetId = topicId?.trim();
      const targetName = topicName?.trim().toLowerCase();

      const srvById = targetId ? availData?.byTopicId?.[targetId] : undefined;
      const srvByName = targetName ? availData?.byTopicName?.[targetName] : undefined;

      const ctxNotesCount = studyMaterials.filter((m) => {
        if ((m as any).status && String((m as any).status).toUpperCase() !== 'PUBLISHED') return false;
        const mId = m.topicId?.trim();
        const mName = m.topicName?.trim().toLowerCase();
        return (targetId && mId === targetId) || (targetName && mName === targetName);
      }).length;
      const notesCount = Math.max(ctxNotesCount, srvById?.notesCount || 0, srvByName?.notesCount || 0);

      const ctxMcqCount = countPublishedMcqsInDocs(syllabusMCQs as any[], targetId, targetName);
      const mcqCount = Math.max(ctxMcqCount, srvById?.mcqCount || 0, srvByName?.mcqCount || 0);
      const pyqCount = Math.max(srvById?.pyqCount || 0, srvByName?.pyqCount || 0);

      const tnLower = topicName?.trim().toLowerCase() || '';
      const isReasoningTopic = tnLower.includes('reasoning and analytical ability');
      const isDescriptiveTopic = /noting in approx|drafting in approx|draft major penalty charge sheet/.test(tnLower);
      const effectiveMcqCount = isReasoningTopic ? 1000 : mcqCount;

      const ctxVideoCount = matchVideosForTopic(
        [...(lessons || []), ...(videoClasses || [])].filter(
          (v: any) => !v.status || String(v.status).toUpperCase() === 'PUBLISHED'
        ),
        topicId,
        topicName,
        subTopics
      ).length;
      const videoCount = Math.max(ctxVideoCount, srvById?.videoCount || 0, srvByName?.videoCount || 0);

      return {
        notesCount,
        mcqCount: effectiveMcqCount,
        videoCount,
        pyqCount,
        isReasoningTopic,
        isDescriptiveTopic,
        hasAny: notesCount > 0 || effectiveMcqCount > 0 || videoCount > 0 || pyqCount > 0 || isDescriptiveTopic,
      };
    };
  }, [studyMaterials, syllabusMCQs, videoClasses, lessons, availData]);

  const studentEntitlements = useMemo(
    () => ({
      canPracticeMcqs: checkIsPro(userData || null, examCategory),
      canWatchVideos: hasExamVideoAccess(userData as any, examCategory),
      canReadPremiumNotes: hasExamPremiumPdfAccess(userData as any, examCategory),
    }),
    [userData, examCategory]
  );

  // Flatten all topics for instant global search (2-tap access!)
  const allFlattenedTopics = useMemo<FlattenedSyllabusTopic[]>(() => {
    if (!blueprint?.parts) return [];
    const list: FlattenedSyllabusTopic[] = [];
    blueprint.parts.forEach((part: any, partIdx: number) => {
      (part.sections || []).forEach((section: any, sectionIdx: number) => {
        const rawTopics = section.topics || section.randomFrom?.topics || [];
        rawTopics.forEach((t: any, topicIdx: number) => {
          const isStr = typeof t === 'string';
          const id = isStr
            ? `${examCategory}-${partIdx}-${sectionIdx}-${topicIdx}`
            : t.id || `${examCategory}-${partIdx}-${sectionIdx}-${topicIdx}`;
          const name = isStr ? t : t.name;
          const questions = isStr ? 0 : t.questions || 0;
          const subTopics = isStr ? [] : t.subTopics || [];
          list.push({
            id,
            name,
            questions,
            subTopics,
            partName: part.partName,
            sectionName: section.sectionName,
            partIdx,
            sectionIdx,
            topicIdx,
            searchTokens: buildSearchTokens(name, section.sectionName, subTopics),
          });
        });
      });
    });
    return list;
  }, [blueprint, examCategory]);

  const globalSearchResults = useMemo(() => {
    if (!globalQuery.trim()) return [];
    return allFlattenedTopics.filter((t) => matchesSyllabusQuery(t, globalQuery));
  }, [allFlattenedTopics, globalQuery]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recentSearches.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
    setRecentSearches(next);
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const openSubject = (partIdx: number, sectionIdx: number) => {
    level1ScrollY.current = window.scrollY;
    setSelectedSubject({ partIdx, sectionIdx });
    setSubjectQuery('');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const backToSubjects = () => {
    setSelectedSubject(null);
    setSubjectQuery('');
    requestAnimationFrame(() => {
      window.scrollTo({ top: level1ScrollY.current, behavior: 'instant' as ScrollBehavior });
    });
  };

  const openTopicSheet = (topic: { id: string; name: string; subjectName: string; subTopics?: string[] }) => {
    if (globalQuery.trim()) saveRecentSearch(globalQuery);
    setActiveTopic({
      id: topic.id,
      name: topic.name,
      subjectName: topic.subjectName,
      subTopics: topic.subTopics || [],
    });
  };

  const activeSectionTopics: FlattenedSyllabusTopic[] = useMemo(() => {
    if (!selectedSubject) return [];
    return allFlattenedTopics.filter(
      (t) => t.partIdx === selectedSubject.partIdx && t.sectionIdx === selectedSubject.sectionIdx
    );
  }, [allFlattenedTopics, selectedSubject]);

  const filteredSectionTopics = useMemo(() => {
    if (!subjectQuery.trim()) return activeSectionTopics;
    return activeSectionTopics.filter((t) => matchesSyllabusQuery(t, subjectQuery));
  }, [activeSectionTopics, subjectQuery]);

  const alternativeTopicsForSheet: AlternativeTopicSuggestion[] = useMemo(() => {
    if (!activeTopic) return [];
    return allFlattenedTopics
      .filter((t) => t.sectionName === activeTopic.subjectName && t.id !== activeTopic.id)
      .map((t) => ({
        id: t.id,
        name: t.name,
        hasResources: getTopicResources(t.id, t.name, t.subTopics).hasAny,
      }))
      .filter((t) => t.hasResources);
  }, [activeTopic, allFlattenedTopics, getTopicResources]);

  if (isDashboardLoading) {
    return (
      <div className="space-y-3 py-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!blueprint) {
    return (
      <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
        <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
        <h2 className="text-lg font-bold text-[#0F172A]">Syllabus not available</h2>
        <p className="text-sm text-slate-600">
          Syllabus configuration for {examCategory} is currently being updated.
        </p>
      </div>
    );
  }

  const totalExamQuestions = (blueprint.parts || []).reduce(
    (sum: number, p: any) => sum + (p.totalQuestions || 0),
    0
  );

  // Resolve current Level 2 subject if selected
  const activePart = selectedSubject ? blueprint.parts[selectedSubject.partIdx] : null;
  const activeSection =
    activePart && selectedSubject ? activePart.sections[selectedSubject.sectionIdx] : null;

  const getStatusBadge = (topicId: string, res: TopicResourceCounts) => {
    return resolveTopicStatusBadge({
      counts: res,
      entitlements: studentEntitlements,
      isLoading: availLoading && syllabusMCQs.length === 0,
      hasLoadError: availError && syllabusMCQs.length === 0,
      isCompleted: completedTopicIds.has(topicId),
      isInProgress: inProgressTopicIds.has(topicId),
    });
  };

  return (
    <div className="space-y-4">
      {/* ============================================================
          LEVEL 2 — SELECT TOPIC (When a subject is opened)
          ============================================================ */}
      {selectedSubject && activeSection ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={backToSubjects}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>All Subjects</span>
          </button>

          {/* Compact Subject Header */}
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {activePart?.partName}
              </p>
              <h2 className="text-xl font-bold text-[#0F172A] mt-0.5 leading-snug">
                {activeSection.sectionName}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {pluralize(activeSectionTopics.length, 'Topic')} •{' '}
                {pluralize(
                  activeSection.topics
                    ? activeSection.topics.reduce((s: number, t: any) => s + (t.questions || 0), 0)
                    : activeSection.randomFrom?.questions || 0,
                  'Examination Question'
                )}
              </p>
            </div>

            {/* Subject progress bar */}
            {(() => {
              const done = activeSectionTopics.filter((t) => completedTopicIds.has(t.id)).length;
              const pct =
                activeSectionTopics.length > 0
                  ? Math.round((done / activeSectionTopics.length) * 100)
                  : 0;
              return (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-600">
                    <span>Subject Progress</span>
                    <span>
                      {done}/{activeSectionTopics.length} completed ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#15803D] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Search within subject */}
          <div className="relative">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={subjectQuery}
              onChange={(e) => setSubjectQuery(e.target.value)}
              placeholder={`Search within ${activeSection.sectionName}...`}
              aria-label={`Search topics within ${activeSection.sectionName}`}
              className="w-full h-12 pl-10 pr-10 rounded-xl border border-slate-200 bg-white text-base text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D62927]/30 focus:border-[#D62927]"
            />
            {subjectQuery && (
              <button
                type="button"
                onClick={() => setSubjectQuery('')}
                aria-label="Clear subject search"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Topic Rows */}
          {filteredSectionTopics.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
              <p className="text-base font-semibold text-[#0F172A]">No matching topics</p>
              <p className="text-sm text-slate-600">Try a shorter keyword or clear the search filter.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredSectionTopics.map((topic, idx) => {
                const res = getTopicResources(topic.id, topic.name, topic.subTopics);
                const status = getStatusBadge(topic.id, res);
                const num = String(idx + 1).padStart(2, '0');

                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() =>
                      openTopicSheet({
                        id: topic.id,
                        name: topic.name,
                        subjectName: activeSection.sectionName,
                        subTopics: topic.subTopics,
                      })
                    }
                    className="w-full min-h-[64px] p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 text-left flex items-start gap-3 transition-colors"
                  >
                    <span className="text-sm font-bold text-slate-400 tabular-nums pt-0.5 shrink-0">
                      {num}.
                    </span>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-base font-semibold text-[#0F172A] leading-snug break-words">
                        {topic.name}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        {res.hasAny ? (
                          <>
                            {res.videoCount > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Video className="h-3.5 w-3.5 text-[#D62927]" />
                                {pluralize(res.videoCount, 'Video')}
                              </span>
                            )}
                            {res.notesCount > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <FileText className="h-3.5 w-3.5 text-[#15803D]" />
                                {pluralize(res.notesCount, 'Note')}
                              </span>
                            )}
                            {res.mcqCount > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <PlayCircle className="h-3.5 w-3.5 text-blue-600" />
                                {pluralize(res.mcqCount, 'MCQ')}
                              </span>
                            )}
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-0.5">
                      <span
                        className={cn(
                          'text-xs font-semibold px-2.5 py-1 rounded-md',
                          status.className
                        )}
                      >
                        {status.kind === 'COMING_SOON' ? t(preferredLanguage, 'status.comingSoon') : status.label}
                      </span>
                      <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ============================================================
           LEVEL 1 — SELECT SUBJECT
           ============================================================ */
        <div className="space-y-4">
          {/* Compact Exam Overview Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm">
            <span className="font-semibold text-[#0F172A]">{blueprint.examName}</span>
            <span className="inline-flex items-center gap-2 text-slate-600 font-medium">
              <span>{pluralize(totalExamQuestions, 'Question')}</span>
              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {blueprint.totalDurationMinutes} Minutes
              </span>
            </span>
          </div>

          {/* Global Syllabus Search (2-tap direct open) */}
          <div className="space-y-2">
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder={t(preferredLanguage, 'learn.searchPlaceholder')}
                aria-label="Search syllabus topics"
                className="w-full h-12 pl-11 pr-10 rounded-xl border border-slate-200 bg-white text-base text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D62927]/30 focus:border-[#D62927]"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quick suggestion chips / recent searches when search is empty */}
            {!globalQuery && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(recentSearches.length > 0
                  ? recentSearches
                  : ['BODMAS', 'POSB', 'PLI', 'Postage', 'Manual V']
                ).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setGlobalQuery(chip)}
                    className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-[#D62927]/40 hover:text-[#D62927]"
                  >
                    {recentSearches.length > 0 && <History className="h-3 w-3 text-slate-400" />}
                    {chip}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search Results View (Opens Level 3 Topic Learning Centre in 1 tap!) */}
          {globalQuery.trim() ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {pluralize(globalSearchResults.length, 'matching topic')}
              </p>

              {globalSearchResults.length === 0 ? (
                <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
                  <p className="text-base font-semibold text-[#0F172A]">No topics found for &ldquo;{globalQuery}&rdquo;</p>
                  <p className="text-sm text-slate-600">
                    Try searching for BODMAS, Percentage, Postage, PLI, RPLI, POSB, SB, or RD.
                  </p>
                </div>
              ) : (
                globalSearchResults.map((topic) => {
                  const res = getTopicResources(topic.id, topic.name, topic.subTopics);
                  const status = getStatusBadge(topic.id, res);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() =>
                        openTopicSheet({
                          id: topic.id,
                          name: topic.name,
                          subjectName: topic.sectionName,
                          subTopics: topic.subTopics,
                        })
                      }
                      className="w-full min-h-[64px] p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/40 text-left flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-[#D62927]">{topic.sectionName}</p>
                        <p className="text-base font-semibold text-[#0F172A] leading-snug break-words">
                          {topic.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={cn('text-xs font-semibold px-2.5 py-1 rounded-md', status.className)}>
                          {status.label}
                        </span>
                        <ChevronRight className="h-5 w-5 text-slate-400" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* Continue Learning Shortcut */}
              {lastOpenedTopic && (
                <button
                  type="button"
                  onClick={() =>
                    openTopicSheet({
                      id: lastOpenedTopic.topicId,
                      name: lastOpenedTopic.topicName,
                      subjectName: lastOpenedTopic.subjectName,
                    })
                  }
                  className="w-full p-4 rounded-xl bg-[#0F172A] text-white text-left flex items-center justify-between gap-3 hover:bg-slate-800 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#E8B529] uppercase tracking-wide">
                      Continue Learning
                    </p>
                    <p className="text-base font-bold truncate mt-0.5">{lastOpenedTopic.topicName}</p>
                    {lastOpenedTopic.subjectName && (
                      <p className="text-xs text-slate-300 truncate">{lastOpenedTopic.subjectName}</p>
                    )}
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#D62927] text-white text-sm font-semibold">
                    Resume
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              )}

              {/* Compact Part Filter (All | Part A | Part B) */}
              {(blueprint.parts || []).length > 1 && (
                <div className="flex items-center gap-2" role="tablist" aria-label="Filter syllabus parts">
                  {(
                    [
                      { id: 'all', label: t(preferredLanguage, 'part.all') },
                      { id: 'partA', label: t(preferredLanguage, 'part.a') },
                      { id: 'partB', label: t(preferredLanguage, 'part.b') },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      role="tab"
                      aria-selected={partFilter === pill.id}
                      onClick={() => setPartFilter(pill.id)}
                      className={cn(
                        'min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-semibold border transition-colors',
                        partFilter === pill.id
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      )}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Subject Cards Grouped by Exam Part (Collapsed — No Topic Wall!) */}
              <div className="space-y-5">
                {(blueprint.parts || [])
                  .map((part: any, partIdx: number) => ({ part, partIdx }))
                  .filter(({ partIdx }: { part: any; partIdx: number }) =>
                    partFilter === 'all' ? true : partFilter === 'partA' ? partIdx === 0 : partIdx >= 1
                  )
                  .map(({ part, partIdx }: { part: any; partIdx: number }) => (
                  <section key={partIdx} className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2 px-0.5">
                      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                        {part.partName}
                      </h2>
                      <span className="text-xs font-semibold text-slate-500 shrink-0">
                        {pluralize(part.totalQuestions || 0, 'Question')}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {(part.sections || []).map((section: any, sectionIdx: number) => {
                        const secTopics = allFlattenedTopics.filter(
                          (t) => t.partIdx === partIdx && t.sectionIdx === sectionIdx
                        );
                        const weightage = section.topics
                          ? section.topics.reduce((s: number, t: any) => s + (t.questions || 0), 0)
                          : section.randomFrom?.questions || 0;

                        const completedCount = secTopics.filter((t) =>
                          completedTopicIds.has(t.id)
                        ).length;
                        const progressPct =
                          secTopics.length > 0
                            ? Math.round((completedCount / secTopics.length) * 100)
                            : 0;

                        let totalNotes = 0;
                        let totalMcqs = 0;
                        let totalVideos = 0;
                        secTopics.forEach((t) => {
                          const r = getTopicResources(t.id, t.name, t.subTopics);
                          totalNotes += r.notesCount;
                          totalMcqs += r.mcqCount;
                          totalVideos += r.videoCount;
                        });

                        return (
                          <button
                            key={sectionIdx}
                            type="button"
                            onClick={() => openSubject(partIdx, sectionIdx)}
                            className="w-full p-4 rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/50 text-left transition-colors space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <h3 className="text-lg font-bold text-[#0F172A] leading-snug">
                                  {section.sectionName}
                                </h3>
                                <p className="text-sm text-slate-600">
                                  {pluralize(secTopics.length, 'Topic')} •{' '}
                                  <span className="font-semibold text-[#D62927]">
                                    {pluralize(weightage, 'Question')}
                                  </span>
                                </p>
                              </div>
                              <div className="h-10 w-10 rounded-lg bg-[#F8FAFC] flex items-center justify-center shrink-0">
                                <ChevronRight className="h-5 w-5 text-slate-500" aria-hidden="true" />
                              </div>
                            </div>

                            {/* Compact Progress + Resource Summary */}
                            <div className="space-y-2">
                              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#15803D]"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                                <div className="flex flex-wrap items-center gap-3">
                                  {totalVideos > 0 && <span>{pluralize(totalVideos, 'Video')}</span>}
                                  {totalNotes > 0 && <span>{pluralize(totalNotes, 'Note')}</span>}
                                  {totalMcqs > 0 && <span>{pluralize(totalMcqs, 'MCQ')}</span>}
                                  {totalVideos === 0 && totalNotes === 0 && totalMcqs === 0 && (
                                    <span>Materials being prepared</span>
                                  )}
                                </div>
                                <span className="font-medium text-slate-500">{progressPct}% done</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Retrieval error banner with Retry (never silently displays Coming Soon) */}
      {availError && syllabusMCQs.length === 0 && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-sm text-[#D62927]">
          <span className="font-medium">Unable to load topic resource counts right now.</span>
          <button
            type="button"
            onClick={loadAvailability}
            className="px-3 py-1.5 rounded-lg bg-[#D62927] text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ============================================================
          LEVEL 3 — TOPIC LEARNING CENTRE (Bottom Sheet / Panel)
          ============================================================ */}
      {activeTopic && (
        <TopicHubModal
          isOpen={Boolean(activeTopic)}
          onClose={() => setActiveTopic(null)}
          topicId={activeTopic.id}
          topicName={activeTopic.name}
          subjectName={activeTopic.subjectName}
          examCategory={examCategory}
          subTopics={activeTopic.subTopics}
          initialCounts={getTopicResources(activeTopic.id, activeTopic.name, activeTopic.subTopics)}
          alternativeTopics={alternativeTopicsForSheet}
          onSelectAlternative={(alt) => {
            const found = allFlattenedTopics.find((t) => t.id === alt.id);
            setActiveTopic({
              id: alt.id,
              name: alt.name,
              subjectName: found?.sectionName || activeTopic.subjectName,
              subTopics: found?.subTopics || [],
            });
          }}
        />
      )}
    </div>
  );
}
