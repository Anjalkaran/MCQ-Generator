"use client";

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  PlayCircle,
  Video,
  Archive,
  AlertCircle,
  Bookmark,
  MessageSquare,
  ChevronRight,
  Loader2,
  ArrowRight,
  Crown,
  Check,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useDashboard, type SupportedLanguage } from '@/context/dashboard-context';
import { cn, checkIsPro } from '@/lib/utils';
import { generateMCQs } from '@/ai/flows/generate-mcqs';
import { getExamHistoryForUser } from '@/lib/firestore';
import { matchVideosForTopic, pluralize } from '@/lib/syllabus-search';
import { t } from '@/lib/i18n/translations';
import { useToast } from '@/hooks/use-toast';

export interface AlternativeTopicSuggestion {
  id: string;
  name: string;
  hasResources: boolean;
}

interface TopicHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  topicId?: string;
  topicName: string;
  subjectName?: string;
  examCategory: string;
  initialSubTopic?: string;
  subTopics?: string[];
  alternativeTopics?: AlternativeTopicSuggestion[];
  onSelectAlternative?: (topic: { id: string; name: string }) => void;
  initialCounts?: { mcqCount: number; videoCount: number; notesCount: number; pyqCount?: number };
}

const LANGUAGES: { value: SupportedLanguage; label: string }[] = [
  { value: 'English', label: 'English' },
  { value: 'Tamil', label: 'தமிழ்' },
  { value: 'Hindi', label: 'हिन्दी' },
];

export function TopicHubModal({
  isOpen,
  onClose,
  topicId,
  topicName,
  subjectName,
  examCategory,
  initialSubTopic,
  subTopics = [],
  alternativeTopics = [],
  onSelectAlternative,
  initialCounts,
}: TopicHubModalProps) {
  const {
    studyMaterials,
    syllabusMCQs,
    videoClasses,
    lessons,
    isLoading,
    user,
    userData,
    topics,
    preferredLanguage,
    setPreferredLanguage,
  } = useDashboard();
  const router = useRouter();
  const { toast } = useToast();
  const isPro = checkIsPro(userData, examCategory);

  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedSubTopic, setSelectedSubTopic] = useState<string | null>(initialSubTopic || null);
  const [expandedPanel, setExpandedPanel] = useState<'notes' | 'practice' | 'videos' | 'descriptive' | null>(null);
  const [showDescriptiveModel, setShowDescriptiveModel] = useState(false);
  const [quizQuestionCount, setQuizQuestionCount] = useState<number>(20);
  const [attendedMCQsCount, setAttendedMCQsCount] = useState<number | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);

  useEffect(() => {
    setSelectedSubTopic(initialSubTopic || null);
    setExpandedPanel(null);
  }, [topicId, initialSubTopic]);

  // Save as "Continue Learning" topic in localStorage when opened
  useEffect(() => {
    if (isOpen && topicId && topicName) {
      try {
        localStorage.setItem(
          'anjalkaran_last_topic',
          JSON.stringify({
            topicId,
            topicName,
            subjectName: subjectName || '',
            examCategory,
            language: preferredLanguage,
            openedAt: Date.now(),
          })
        );
        const savedBookmarks: string[] = JSON.parse(
          localStorage.getItem('anjalkaran_topic_bookmarks') || '[]'
        );
        setIsBookmarked(savedBookmarks.includes(topicId));
      } catch {
        // Ignore storage errors
      }
    }
  }, [isOpen, topicId, topicName, subjectName, examCategory, preferredLanguage]);

  useEffect(() => {
    let active = true;
    const fetchHistory = async () => {
      if (user && topicId && isOpen) {
        try {
          const history = await getExamHistoryForUser(user.uid);
          if (!active) return;
          const topicHistory = history.filter((h) => h.topicId === topicId);
          const answeredQuestions = new Set(topicHistory.flatMap((h) => h.questions || []));
          setAttendedMCQsCount(answeredQuestions.size);
        } catch (e) {
          console.error('Error fetching exam history', e);
        }
      }
    };
    fetchHistory();
    return () => {
      active = false;
    };
  }, [user, topicId, isOpen]);

  const materials = useMemo(() => {
    let filtered = studyMaterials
      ? studyMaterials.filter(
          (m) =>
            (topicId && m.topicId === topicId) ||
            (m.topicName && m.topicName.trim().toLowerCase() === topicName.trim().toLowerCase())
        )
      : [];
    if (selectedSubTopic && selectedSubTopic !== 'All') {
      const subUpper = selectedSubTopic.toUpperCase();
      filtered = filtered.filter(
        (m) =>
          m.subTopic === selectedSubTopic ||
          m.fileName.toUpperCase().includes(subUpper) ||
          (m as any).content?.toUpperCase().includes(subUpper)
      );
    }
    return filtered;
  }, [studyMaterials, topicId, topicName, selectedSubTopic]);

  const topicMCQs = useMemo(() => {
    if (!syllabusMCQs) return [];
    const targetId = topicId?.trim();
    const targetName = topicName?.trim().toLowerCase();

    let filtered = syllabusMCQs.filter((m) => {
      const mId = m.topicId?.trim();
      const mName = m.topicName?.trim().toLowerCase();
      return (targetId && mId === targetId) || (targetName && mName === targetName);
    });

    if (selectedSubTopic && selectedSubTopic !== 'All') {
      const subUpper = selectedSubTopic.toUpperCase();
      filtered = filtered.filter(
        (m) =>
          m.subTopic === selectedSubTopic ||
          m.fileName.toUpperCase().includes(subUpper) ||
          (m as any).content?.toUpperCase().includes(subUpper)
      );
    }

    return filtered;
  }, [syllabusMCQs, topicId, topicName, selectedSubTopic]);

  const matchedVideos = useMemo(() => {
    const combined = [
      ...(lessons || []),
      ...(videoClasses || []),
    ];
    return matchVideosForTopic(combined, topicId, topicName, subTopics);
  }, [lessons, videoClasses, topicId, topicName, subTopics]);

  const totalAvailableMCQs = useMemo(() => {
    let count = 0;
    topicMCQs.forEach((doc) => {
      try {
        if (doc.content) {
          const parsed = JSON.parse(doc.content);
          if (Array.isArray(parsed)) count += parsed.length;
          else if (Array.isArray(parsed.mcqs)) count += parsed.mcqs.length;
          else if (Array.isArray(parsed.questions)) count += parsed.questions.length;
        }
      } catch {
        // Ignore invalid JSON
      }
    });
    return Math.max(count, initialCounts?.mcqCount || 0);
  }, [topicMCQs, initialCounts?.mcqCount]);

  const questionCountOptions = useMemo(() => {
    const base = [10, 20, 25, 50];
    if (totalAvailableMCQs <= 0) return [10, 20];
    const valid = base.filter((n) => n <= totalAvailableMCQs);
    if (!valid.includes(totalAvailableMCQs) && totalAvailableMCQs < 50) {
      valid.push(totalAvailableMCQs);
    }
    return valid.length > 0 ? valid.sort((a, b) => a - b) : [totalAvailableMCQs];
  }, [totalAvailableMCQs]);

  useEffect(() => {
    if (questionCountOptions.length > 0 && !questionCountOptions.includes(quizQuestionCount)) {
      setQuizQuestionCount(questionCountOptions[Math.min(1, questionCountOptions.length - 1)]);
    }
  }, [questionCountOptions, quizQuestionCount]);

  const toggleBookmark = () => {
    if (!topicId) return;
    try {
      const saved: string[] = JSON.parse(
        localStorage.getItem('anjalkaran_topic_bookmarks') || '[]'
      );
      const next = saved.includes(topicId)
        ? saved.filter((id) => id !== topicId)
        : [...saved, topicId];
      localStorage.setItem('anjalkaran_topic_bookmarks', JSON.stringify(next));
      setIsBookmarked(!isBookmarked);
      toast({
        title: !isBookmarked ? 'Topic bookmarked' : 'Bookmark removed',
        description: topicName,
      });
    } catch {
      // Ignore storage errors
    }
  };

  const handleStartPractice = async () => {
    if (isGenerating) return;
    if (!user || !userData) {
      router.push('/auth/login');
      return;
    }
    setIsGenerating(true);
    try {
      const topic = topics?.find((t) => t.id === topicId);
      const res: any = await generateMCQs({
        topic: topicName || topic?.title || 'Topic MCQs',
        category: topic?.categoryId || 'uncategorized',
        numberOfQuestions: Math.min(quizQuestionCount, totalAvailableMCQs || quizQuestionCount),
        examCategory: userData.examCategory,
        part: topic?.part,
        material: topic?.material,
        userId: user.uid,
        topicId: topicId || topicName,
        language: preferredLanguage,
        subTopic: selectedSubTopic || undefined,
      });

      if (res && res.quizId) {
        onClose();
        router.push(`/quiz/${res.quizId}`);
      } else {
        toast({
          title: 'Could not start practice',
          description: 'Please try again in a moment.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error generating exam:', error);
      toast({
        title: 'Practice unavailable right now',
        description: 'Please check your connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const tnLower = topicName?.trim().toLowerCase() || '';
  const isReasoningTopic = tnLower.includes('reasoning and analytical ability');
  const isDescriptiveTopic = /noting in approx|drafting in approx|draft major penalty charge sheet/.test(tnLower);
  const descriptiveExercise = useMemo(() => {
    if (!isDescriptiveTopic) return null;
    if (tnLower.includes('noting')) {
      return {
        title: 'Official Noting Exercise (~200 words | 15 Marks)',
        prompt: 'A Branch Postmaster (BPM) has reported shortage of ₹18,500 during surprise verification by the Inspector Posts. Prepare a concise office note for the Superintendent of Post Offices recommending immediate put-off duty and preliminary inquiry.',
        modelAnswer:
          'PUC: Inspection Report dated 15.12.2026 from IP (Sub-Division) regarding cash shortage of ₹18,500 at ABC Branch Post Office.\n\n2. During surprise verification on 15.12.2026, the physical cash balance was ₹2,100 against the BO Account balance of ₹20,600, leaving an unexplained shortage of ₹18,500. The BPM admitted the shortage in writing.\n\n3. Under Rule 12 of the GDS (Conduct & Engagement) Rules, 2020, retention of the BPM on duty is prejudicial to public interest and fair inquiry. Immediate put-off duty is warranted alongside recovery action under PAD Act/departmental rules and lodging of police FIR if full amount is not credited.\n\n4. Submitted for approval of: (a) ratifying put-off duty order under Rule 12, (b) ordering detailed past-work verification of POSB/eMO for the past 12 months, and (c) initiating Rule 10 major penalty disciplinary proceedings.',
      };
    }
    if (tnLower.includes('drafting')) {
      return {
        title: 'Official Drafting Exercise (~200 words | 15 Marks)',
        prompt: 'Draft a formal Memorandum to a Postal Assistant calling for explanation within 7 days for habitual late attendance and pending public grievance disposal.',
        modelAnswer:
          'DEPARTMENT OF POSTS, INDIA\nOffice of the Superintendent of Post Offices, XYZ Division\nMemo No. B2/Disc/2026 dated 22.12.2026\n\nMEMORANDUM\n\nIt has been reported by the Postmaster, XYZ HO that Shri/Smt. [Name], Postal Assistant, attended office after 10:30 hrs on six occasions during November 2026 without prior permission and kept 14 public grievance cases pending beyond the prescribed 7-day disposal norm.\n\n2. Habitual late attendance and dereliction of duty violate Rule 3(1)(ii) and 3(1)(iii) of the CCS (Conduct) Rules, 1964.\n\n3. Shri/Smt. [Name] is hereby directed to submit a written explanation within 7 days of receipt of this Memorandum showing cause why disciplinary action should not be initiated, failing which action will be taken ex parte.\n\n[Signature]\nSuperintendent of Post Offices\nXYZ Division',
      };
    }
    return {
      title: 'Draft Major Penalty Charge Sheet (Rule 14 CCS CCA | 20 Marks)',
      prompt: 'Prepare the structure and operative Articles of Charge (Annexure I–IV) for a Rule 14 Major Penalty Charge Sheet against an official who misappropriated ₹25,000 from an RD account.',
      modelAnswer:
        'MEMORANDUM (Rule 14 of CCS (CCA) Rules, 1965)\n- Standard 4-paragraph Memorandum giving 10/15 days for written statement of defence.\n- Annexure I (Articles of Charge): Article I — Accepted ₹25,000 from depositor of RD A/c No. XXXXX on [Date], made passbook entry, failed to account into Finacle CBS/SO Daily Account, thereby contravening Rule 3(1)(i), (ii), (iii) of CCS (Conduct) Rules, 1964.\n- Annexure II (Statement of Imputations of Misconduct): Chronological narrative of receipt, non-credit, depositor complaint, and verification.\n- Annexure III (List of Documents): RD Passbook, Receipt Book, Finacle Ledger, SO Daily Account, Written Statement.\n- Annexure IV (List of Witnesses): Depositor, Counter Supervisor, Inspector Posts (Investigating Officer).',
    };
  }, [isDescriptiveTopic, tnLower]);
  const effectiveAvailableMCQs = isReasoningTopic ? 1000 : totalAvailableMCQs;
  const hasAnyResource = materials.length > 0 || effectiveAvailableMCQs > 0 || matchedVideos.length > 0 || isDescriptiveTopic;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl max-h-[88vh] overflow-y-auto px-4 pt-5 pb-8 sm:max-w-xl sm:mx-auto sm:rounded-2xl sm:mb-6 bg-white"
      >
        {/* Drag handle visual cue for mobile */}
        <div className="mx-auto w-10 h-1 rounded-full bg-slate-300 mb-4 sm:hidden" aria-hidden="true" />

        <SheetHeader className="text-left space-y-1 pb-4 border-b border-slate-100">
          {subjectName && (
            <p className="text-xs font-semibold text-[#D62927] uppercase tracking-wide">
              {subjectName}
            </p>
          )}
          <SheetTitle className="text-xl font-bold text-[#0F172A] leading-snug pr-6">
            {topicName}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Learning resources and practice actions for {topicName}
          </SheetDescription>

          {/* Language Selector Pills */}
          <div className="flex items-center gap-2 pt-3" role="group" aria-label="Select topic language">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.value}
                type="button"
                onClick={() => setPreferredLanguage(lang.value)}
                className={cn(
                  'min-h-[40px] px-3.5 rounded-lg text-sm font-semibold border transition-colors',
                  preferredLanguage === lang.value
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                )}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </SheetHeader>

        {/* Sub-topic Filter Chips (if applicable) */}
        {subTopics.length > 0 && (
          <div className="py-3 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-2">Filter by sub-topic</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSubTopic(null)}
                className={cn(
                  'min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors',
                  !selectedSubTopic
                    ? 'bg-[#D62927] text-white border-[#D62927]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                )}
              >
                All
              </button>
              {subTopics.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubTopic(sub)}
                  className={cn(
                    'min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors',
                    selectedSubTopic === sub
                      ? 'bg-[#D62927] text-white border-[#D62927]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  )}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Empty State when no resources exist yet */}
        {!isLoading && !hasAnyResource ? (
          <div className="py-6 space-y-5">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
              <Clock className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-base font-semibold text-[#0F172A]">{t(preferredLanguage, 'topic.materialsPreparing')}</p>
                <p className="text-sm text-slate-600 mt-1">
                  Video classes, notes, and practice MCQs for this topic are currently being reviewed and will appear here automatically.
                </p>
              </div>
            </div>

            {alternativeTopics.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Ready to study in this subject
                </p>
                <div className="space-y-2">
                  {alternativeTopics.slice(0, 3).map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => onSelectAlternative?.(alt)}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 bg-white hover:border-[#D62927]/40 flex items-center justify-between text-left"
                    >
                      <span className="text-sm font-semibold text-[#0F172A]">{alt.name}</span>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 space-y-2.5">
            {/* 1. Watch Video Class (Dynamic) */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                disabled={matchedVideos.length === 0}
                onClick={() => setExpandedPanel(expandedPanel === 'videos' ? null : 'videos')}
                className={cn(
                  'w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors',
                  matchedVideos.length > 0 ? 'hover:bg-slate-50' : 'opacity-65 cursor-default'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-[#FCE8E9] text-[#D62927] flex items-center justify-center shrink-0">
                    <Video className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[#0F172A]">{t(preferredLanguage, 'topic.watchVideo')}</p>
                    <p className="text-xs text-slate-600">
                      {matchedVideos.length > 0
                        ? `${pluralize(matchedVideos.length, 'class', 'classes')} available`
                        : t(preferredLanguage, 'topic.videoPreparing')}
                    </p>
                  </div>
                </div>
                {matchedVideos.length > 0 && (
                  <ChevronRight
                    className={cn(
                      'h-5 w-5 text-slate-400 shrink-0 transition-transform',
                      expandedPanel === 'videos' && 'rotate-90'
                    )}
                  />
                )}
              </button>

              {expandedPanel === 'videos' && matchedVideos.length > 0 && (
                <div className="px-4 pb-3 pt-1 border-t border-slate-100 space-y-2">
                  {matchedVideos.map((vid) => (
                    <Link
                      key={vid.id}
                      href={`/dashboard/video-classes?video=${encodeURIComponent(vid.id)}`}
                      onClick={onClose}
                      className="flex items-center justify-between gap-2 min-h-[48px] px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-[#FCE8E9]/60 border border-slate-200/80 text-sm font-medium text-[#0F172A]"
                    >
                      <span className="line-clamp-2">{vid.title}</span>
                      <PlayCircle className="h-5 w-5 text-[#D62927] shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Study Notes */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {materials.length === 1 ? (
                <Link
                  href={`/dashboard/read-material/${materials[0].id}`}
                  onClick={onClose}
                  className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-lg bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-[#0F172A]">Study Notes</p>
                      <p className="text-xs text-slate-600 truncate">{materials[0].fileName}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={materials.length === 0}
                    onClick={() => setExpandedPanel(expandedPanel === 'notes' ? null : 'notes')}
                    className={cn(
                      'w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors',
                      materials.length > 0 ? 'hover:bg-slate-50' : 'opacity-65 cursor-default'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-lg bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#0F172A]">{t(preferredLanguage, 'topic.studyNotes')}</p>
                        <p className="text-xs text-slate-600">
                          {materials.length > 0
                            ? `${pluralize(materials.length, 'note')} available`
                            : t(preferredLanguage, 'topic.notesPreparing')}
                        </p>
                      </div>
                    </div>
                    {materials.length > 0 && (
                      <ChevronRight
                        className={cn(
                          'h-5 w-5 text-slate-400 shrink-0 transition-transform',
                          expandedPanel === 'notes' && 'rotate-90'
                        )}
                      />
                    )}
                  </button>
                  {expandedPanel === 'notes' && materials.length > 1 && (
                    <div className="px-4 pb-3 pt-1 border-t border-slate-100 space-y-2">
                      {materials.map((mat) => (
                        <Link
                          key={mat.id}
                          href={`/dashboard/read-material/${mat.id}`}
                          onClick={onClose}
                          className="flex items-center justify-between gap-2 min-h-[48px] px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200/80 text-sm font-medium text-[#0F172A]"
                        >
                          <span className="line-clamp-2">{mat.fileName}</span>
                          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 3. Practice MCQs / Reasoning V2 / Descriptive Assessment */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                disabled={effectiveAvailableMCQs === 0 && !isDescriptiveTopic}
                onClick={() => {
                  if (isReasoningTopic) {
                    onClose();
                    router.push('/dashboard/reasoning-test');
                    return;
                  }
                  if (isDescriptiveTopic) {
                    setExpandedPanel(expandedPanel === 'descriptive' ? null : 'descriptive');
                    return;
                  }
                  setExpandedPanel(expandedPanel === 'practice' ? null : 'practice');
                }}
                className={cn(
                  'w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors',
                  effectiveAvailableMCQs > 0 ? 'hover:bg-slate-50' : 'opacity-65 cursor-default'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <PlayCircle className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[#0F172A]">
                      {isDescriptiveTopic ? 'Descriptive Assessment' : t(preferredLanguage, 'topic.practiceMcqs')}
                    </p>
                    <p className="text-xs text-slate-600">
                      {isReasoningTopic
                        ? '1,000 trilingual questions available (Reasoning V2)'
                        : isDescriptiveTopic
                        ? 'Subjective writing exercise (Noting / Drafting / Charge Sheet)'
                        : effectiveAvailableMCQs > 0
                        ? `${pluralize(effectiveAvailableMCQs, 'question')} available${
                            attendedMCQsCount ? ` • ${attendedMCQsCount} practised` : ''
                          }`
                        : t(preferredLanguage, 'topic.mcqsPreparing')}
                    </p>
                  </div>
                </div>
                {effectiveAvailableMCQs > 0 && (
                  <ChevronRight
                    className={cn(
                      'h-5 w-5 text-slate-400 shrink-0 transition-transform',
                      expandedPanel === 'practice' && 'rotate-90'
                    )}
                  />
                )}
              </button>

              {expandedPanel === 'descriptive' && descriptiveExercise && (
                <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3 bg-[#F8FAFC]">
                  <p className="text-xs font-bold text-[#0F172A]">{descriptiveExercise.title}</p>
                  <p className="text-xs text-slate-700 leading-relaxed">{descriptiveExercise.prompt}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDescriptiveModel((v) => !v)}
                    className="w-full min-h-[40px] text-xs font-semibold"
                  >
                    {showDescriptiveModel ? 'Hide Model Answer' : 'View Model Answer & Format'}
                  </Button>
                  {showDescriptiveModel && (
                    <pre className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                      {descriptiveExercise.modelAnswer}
                    </pre>
                  )}
                </div>
              )}

              {expandedPanel === 'practice' && totalAvailableMCQs > 0 && (
                <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-3 bg-[#F8FAFC]">
                  <div>
                    <p className="text-xs font-semibold text-slate-600 mb-2">Number of questions</p>
                    <div className="flex flex-wrap gap-2">
                      {questionCountOptions.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setQuizQuestionCount(cnt)}
                          className={cn(
                            'min-h-[40px] min-w-[52px] px-3 rounded-lg text-sm font-semibold border transition-colors',
                            quizQuestionCount === cnt
                              ? 'bg-[#D62927] text-white border-[#D62927]'
                              : 'bg-white text-[#0F172A] border-slate-200'
                          )}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {!isPro ? (
                    <Button
                      asChild
                      className="w-full min-h-[48px] bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-xl"
                    >
                      <Link href="/dashboard/upgrade" onClick={onClose}>
                        <Crown className="mr-2 h-4 w-4 text-[#E8B529]" />
                        Upgrade to Practise Topic MCQs
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      disabled={isGenerating}
                      onClick={handleStartPractice}
                      className="w-full min-h-[48px] bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-xl"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Preparing {quizQuestionCount} Questions...
                        </>
                      ) : (
                        <>
                          Start Practice ({quizQuestionCount} Qs • {preferredLanguage})
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Secondary Quick Actions Grid */}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link
                href={`/dashboard/pyq?topic=${encodeURIComponent(topicName)}`}
                onClick={onClose}
                className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-sm font-medium text-[#0F172A]"
              >
                <Archive className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{t(preferredLanguage, 'topic.pyqs')}</span>
              </Link>

              <Link
                href={`/dashboard/mistakes?topic=${encodeURIComponent(topicName)}`}
                onClick={onClose}
                className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-sm font-medium text-[#0F172A]"
              >
                <AlertCircle className="h-4 w-4 text-[#D62927] shrink-0" />
                <span>{t(preferredLanguage, 'topic.myMistakes')}</span>
              </Link>

              <button
                type="button"
                onClick={toggleBookmark}
                className={cn(
                  'min-h-[48px] px-3 py-2.5 rounded-xl border flex items-center gap-2 text-sm font-medium transition-colors',
                  isBookmarked
                    ? 'border-[#15803D]/40 bg-emerald-50 text-[#15803D]'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-[#0F172A]'
                )}
              >
                {isBookmarked ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Bookmark className="h-4 w-4 text-slate-600 shrink-0" />
                )}
                <span>{isBookmarked ? t(preferredLanguage, 'topic.saved') : t(preferredLanguage, 'topic.bookmark')}</span>
              </button>

              <Link
                href={`/dashboard/q-and-a?topic=${encodeURIComponent(topicName)}`}
                onClick={onClose}
                className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-sm font-medium text-[#0F172A]"
              >
                <MessageSquare className="h-4 w-4 text-blue-600 shrink-0" />
                <span>{t(preferredLanguage, 'topic.askDoubt')}</span>
              </Link>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
