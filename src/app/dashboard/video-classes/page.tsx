"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Search, PlayCircle, Lock, Loader2, ArrowLeft, Video, CheckCircle2 } from 'lucide-react';
import { useDashboard, type SupportedLanguage } from '@/context/dashboard-context';
import { VideoClassroomPlayer } from '@/components/video/video-classroom-player';
import type { AcademyLesson } from '@/lib/types-v2';
import { cn, getMembershipSummary } from '@/lib/utils';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';

const CLASSROOM_LABELS: Record<SupportedLanguage, { title: string; subtitle: string; continueWatching: string; resume: string; progress: string; completed: string; searchPlaceholder: string }> = {
  English: {
    title: 'Video Classroom',
    subtitle: 'Free demonstration classes and protected subscriber lessons in English, Tamil, and Hindi.',
    continueWatching: 'Continue Watching',
    resume: 'Resume',
    progress: 'Course Progress',
    completed: 'Completed',
    searchPlaceholder: 'Search video classes, subject, or episode ID...',
  },
  Tamil: {
    title: 'வீடியோ வகுப்பறை',
    subtitle: 'தமிழ், ஆங்கிலம் மற்றும் இந்தி மொழிகளில் இலவச மற்றும் சந்தாதாரர் வகுப்புகள்.',
    continueWatching: 'தொடர்ந்து பார்க்கவும்',
    resume: 'தொடரவும்',
    progress: 'பாடநெறி முன்னேற்றம்',
    completed: 'முடிந்தது',
    searchPlaceholder: 'வகுப்பு, பாடம் அல்லது எபிசோட் தேடவும்...',
  },
  Hindi: {
    title: 'वीडियो क्लासरूम',
    subtitle: 'अंग्रेजी, तमिल और हिंदी में निःशुल्क और सब्सक्राइबर वीडियो कक्षाएं।',
    continueWatching: 'देखना जारी रखें',
    resume: 'जारी रखें',
    progress: 'कोर्स प्रगति',
    completed: 'पूर्ण',
    searchPlaceholder: 'वीडियो क्लास, विषय या एपिसोड खोजें...',
  },
};

/**
 * Sample structured Premium Lesson catalog for staging verification of protected playback.
 * Clearly marked as staging preview until Admin uploads production Cloudflare Stream assets.
 */
const STAGING_PREMIUM_LESSONS: AcademyLesson[] = [
  {
    id: 'lesson-b-math-ep001',
    episodeId: 'B-MATH-EP001',
    title: 'BODMAS & Simplification — Fast Exam Shortcuts',
    description: 'Step-by-step arithmetic shortcuts for MTS and Postman Part B questions.',
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    subjectName: 'Basic Arithmetic',
    topicId: 'MTS-PB-S2-T1',
    topicName: 'BODMAS',
    accessTier: 'premium',
    status: 'PUBLISHED',
    variants: {
      English: {
        language: 'English',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-en',
        durationSeconds: 780,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS Rule Order', seconds: 0 },
          { id: 'c2', label: '02. Bracket Simplification Tricks', seconds: 210 },
          { id: 'c3', label: '03. Previous-Year MTS Questions', seconds: 480 },
        ],
      },
      Tamil: {
        language: 'Tamil',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-ta',
        durationSeconds: 820,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS விதிமுறைகள்', seconds: 0 },
          { id: 'c2', label: '02. அடைப்புக்குறி சுருக்குதல்', seconds: 230 },
          { id: 'c3', label: '03. முந்தைய ஆண்டு வினாக்கள்', seconds: 510 },
        ],
      },
      Hindi: {
        language: 'Hindi',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-hi',
        durationSeconds: 800,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS नियम परिचय', seconds: 0 },
          { id: 'c2', label: '02. कोष्ठक सरलीकरण', seconds: 220 },
          { id: 'c3', label: '03. पिछले वर्ष के प्रश्न', seconds: 495 },
        ],
      },
    },
  },
  {
    id: 'lesson-po-guide-ep001',
    episodeId: 'PO-G1-EP001',
    title: 'Post Office Guide Part I — Complete High-Weightage Revision',
    description: 'High-scoring rules covering Business Hours, Payment of Postage, and Prohibited Articles.',
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    subjectName: 'Post Office Guide Part I',
    topicId: 'MTS-PA-S1-T4',
    topicName: 'Payment of postage, stamps and stationery',
    accessTier: 'premium',
    status: 'PUBLISHED',
    variants: {
      English: {
        language: 'English',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-po-g1-ep001-en',
        durationSeconds: 940,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. Types of Post Offices (HO, SO, BO)', seconds: 0 },
          { id: 'c2', label: '02. Night Post Offices & Business Hours', seconds: 320 },
          { id: 'c3', label: '03. Franking & Prepayment Rules', seconds: 640 },
        ],
      },
      Tamil: {
        language: 'Tamil',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-po-g1-ep001-ta',
        durationSeconds: 980,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. அஞ்சலக வகைகள்', seconds: 0 },
          { id: 'c2', label: '02. இரவு அஞ்சலகம் & வேலை நேரம்', seconds: 340 },
          { id: 'c3', label: '03. அஞ்சல் கட்டணம் செலுத்தும் முறை', seconds: 660 },
        ],
      },
    },
  },
];

function VideoClassesContent() {
  const { user, videoClasses, lessons: contextLessons, userData, preferredLanguage, isLoading } = useDashboard();
  const searchParams = useSearchParams();
  const requestedVideoId = searchParams.get('video');

  const [categoryTab, setCategoryTab] = useState<'all' | 'free' | 'premium'>('all');
  const [examFilter, setExamFilter] = useState<'ALL' | 'MTS' | 'POSTMAN' | 'PA'>('ALL');
  const [langFilter, setLangFilter] = useState<'ALL' | SupportedLanguage>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(requestedVideoId);
  const [publishedLessons, setPublishedLessons] = useState<AcademyLesson[]>([]);
  const [loadedFromFirestore, setLoadedFromFirestore] = useState(false);
  const [pilotStatus, setPilotStatus] = useState<'loading' | 'allowed' | 'denied'>('loading');
  const [isPilotAllowlisted, setIsPilotAllowlisted] = useState<boolean>(false);
  const [lastWatched, setLastWatched] = useState<{ videoId: string; title: string; subjectName: string; progressPct: number } | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, { completed: boolean; progressPct: number }>>({});

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      setPilotStatus('denied');
      return;
    }
    let active = true;
    const verifyPilot = async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/cutover/pilot-status', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!active) return;
        const data = await res.json().catch(() => ({}));
        setPilotStatus(res.ok && data?.allowed === true ? 'allowed' : 'denied');
        setIsPilotAllowlisted(Boolean(data?.isPilotAllowlisted));
      } catch {
        if (active) setPilotStatus('denied');
      }
    };
    verifyPilot();
    return () => {
      active = false;
    };
  }, [user, isLoading]);

  useEffect(() => {
    if (!user?.uid || pilotStatus !== 'allowed') return;
    let active = true;
    const loadPublished = async () => {
      try {
        const db = getFirebaseDb();
        if (!db) return;
        const snap = await getDocs(
          query(collection(db, 'lessons'), where('status', '==', 'PUBLISHED'))
        );
        if (!active) return;
        setPublishedLessons(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        setLoadedFromFirestore(true);
      } catch {
        // Non-blocking fallback to dashboard context / staging fixtures
      }
    };
    loadPublished();
    return () => {
      active = false;
    };
  }, [user?.uid, pilotStatus]);

  const effectivePublishedLessons = (
    loadedFromFirestore
      ? publishedLessons
      : (contextLessons || []).filter((l) => l.status === 'PUBLISHED')
  ).filter((l: any) => isPilotAllowlisted || (!l.isInternalPilot && !l.pilotOnly));

  const ui = CLASSROOM_LABELS[preferredLanguage] || CLASSROOM_LABELS.English;

  const hasLessonVideoAccess = (lesson: AcademyLesson): boolean => {
    if (lesson.accessTier === 'free') return true;
    const exams = Array.isArray(lesson.examCategories) && lesson.examCategories.length > 0
      ? lesson.examCategories
      : [userData?.examCategory || 'MTS'];
    return exams.some((ex) => getMembershipSummary(userData as any, ex).hasVideoAccess);
  };

  // Convert existing Firestore YouTube videoClasses into unified AcademyLesson format (Free Classes)
  const allLessons = useMemo<AcademyLesson[]>(() => {
    const existingFree: AcademyLesson[] = (videoClasses || []).map((vc, idx) => {
      const isStagingPlaceholder = !vc.youtubeVideoId || vc.youtubeVideoId.startsWith('stg-');
      return {
        id: vc.id,
        episodeId: `FREE-${String(idx + 1).padStart(3, '0')}`,
        title: vc.title,
        description: vc.description,
        examCategories: vc.examCategories || ['MTS', 'POSTMAN', 'PA'],
        subjectName: 'Free Demonstration Class',
        accessTier: 'free',
        thumbnailUrl: isStagingPlaceholder
          ? undefined
          : `https://img.youtube.com/vi/${vc.youtubeVideoId}/hqdefault.jpg`,
        status: 'PUBLISHED',
        variants: {
          English: {
            language: 'English',
            provider: isStagingPlaceholder ? 'mock_staging' : 'youtube',
            providerAssetId: vc.youtubeVideoId || vc.id,
            durationSeconds: 600,
            status: 'PUBLISHED',
          },
          Tamil: {
            language: 'Tamil',
            provider: isStagingPlaceholder ? 'mock_staging' : 'youtube',
            providerAssetId: vc.youtubeVideoId || vc.id,
            durationSeconds: 640,
            status: 'PUBLISHED',
          },
        },
      };
    });

    const publishedWithVariants = effectivePublishedLessons.filter((l) => {
      if (l.status !== 'PUBLISHED') return false;
      const variants = Object.values(l.variants || {});
      return variants.some((v: any) => v && (!v.status || v.status === 'PUBLISHED'));
    });

    const existingIds = new Set(publishedWithVariants.map((l) => l.episodeId));
    const fallbackStaging = STAGING_PREMIUM_LESSONS.filter((s) => !existingIds.has(s.episodeId));

    return [...existingFree, ...publishedWithVariants, ...fallbackStaging].sort(
      (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999)
    );
  }, [videoClasses, effectivePublishedLessons]);

  useEffect(() => {
    if (requestedVideoId) {
      setSelectedLessonId(requestedVideoId);
    }
  }, [requestedVideoId]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setLastWatched(null);
      setProgressMap({});
      return;
    }
    try {
      const rawLast = localStorage.getItem(`anjalkaran_last_video_${uid}`);
      if (rawLast) {
        const parsed = JSON.parse(rawLast);
        if (parsed?.videoId) setLastWatched(parsed);
      } else {
        setLastWatched(null);
      }
      const nextMap: Record<string, { completed: boolean; progressPct: number }> = {};
      for (const l of allLessons) {
        const raw = localStorage.getItem(`anjalkaran_vprog_${uid}_${l.id}`);
        if (raw) {
          const p = JSON.parse(raw);
          nextMap[l.id] = { completed: Boolean(p.completed), progressPct: Number(p.progressPct || 0) };
        }
      }
      setProgressMap(nextMap);
    } catch {
      // Ignore storage errors
    }

    let active = true;
    user.getIdToken().then((idToken) =>
      fetch('/api/video/progress', { headers: { Authorization: `Bearer ${idToken}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.ok) return;
          if (data.lastWatched?.lessonId) {
            setLastWatched({
              videoId: data.lastWatched.lessonId,
              title: data.lastWatched.title || '',
              subjectName: data.lastWatched.subjectName || '',
              progressPct: Number(data.lastWatched.progressPct || 0),
            });
          }
          if (data.progressByLesson) {
            setProgressMap((prev) => {
              const merged = { ...prev };
              for (const [lid, val] of Object.entries<any>(data.progressByLesson)) {
                merged[lid] = { completed: Boolean(val.completed), progressPct: Number(val.progressPct || 0) };
              }
              return merged;
            });
          }
        })
        .catch(() => {})
    ).catch(() => {});
    return () => { active = false; };
  }, [allLessons, selectedLessonId, user?.uid]);

  const filteredLessons = useMemo(() => {
    return allLessons.filter((lesson) => {
      if (categoryTab === 'free' && lesson.accessTier !== 'free') return false;
      if (categoryTab === 'premium' && lesson.accessTier !== 'premium') return false;
      if (examFilter !== 'ALL' && !(lesson.examCategories || []).includes(examFilter)) return false;
      if (langFilter !== 'ALL' && !lesson.variants?.[langFilter]) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          lesson.title.toLowerCase().includes(q) ||
          lesson.description.toLowerCase().includes(q) ||
          lesson.subjectName.toLowerCase().includes(q) ||
          lesson.episodeId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allLessons, categoryTab, examFilter, langFilter, searchTerm]);

  const selectedIndex = useMemo(
    () => allLessons.findIndex((l) => l.id === selectedLessonId),
    [allLessons, selectedLessonId]
  );
  const selectedLesson = selectedIndex >= 0 ? allLessons[selectedIndex] : null;

  if (isLoading || pilotStatus === 'loading') {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
      </div>
    );
  }

  if (pilotStatus === 'denied') {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-3 my-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#0F172A]">Video Classroom — Internal Pilot</h1>
        <p className="text-sm text-slate-600">
          Academy 2.0 Video Classroom is currently in a controlled internal pilot and is not yet open to general student accounts.
        </p>
      </div>
    );
  }

  // Active Video Player View
  if (selectedLesson) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedLessonId(null)}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Video Classes</span>
        </button>

        <VideoClassroomPlayer
          lesson={selectedLesson}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex < allLessons.length - 1}
          onPrevLesson={() =>
            selectedIndex > 0 && setSelectedLessonId(allLessons[selectedIndex - 1].id)
          }
          onNextLesson={() =>
            selectedIndex < allLessons.length - 1 &&
            setSelectedLessonId(allLessons[selectedIndex + 1].id)
          }
        />
      </div>
    );
  }

  const completedLessonsCount = allLessons.filter((l) => progressMap[l.id]?.completed).length;
  const courseProgressPct = allLessons.length > 0 ? Math.round((completedLessonsCount / allLessons.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">{ui.title}</h1>
          <p className="text-sm text-slate-600">{ui.subtitle}</p>
        </div>
        <div className="text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2 shrink-0">
          {ui.progress}: <span className="text-[#0F172A] font-bold">{completedLessonsCount}/{allLessons.length}</span> ({courseProgressPct}%)
        </div>
      </div>

      {lastWatched && allLessons.some((l) => l.id === lastWatched.videoId) && (
        <div className="rounded-xl border border-[#D62927]/25 bg-red-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D62927]">{ui.continueWatching}</p>
            <p className="text-sm font-bold text-[#0F172A] truncate">{lastWatched.title}</p>
            <p className="text-xs text-slate-600 truncate">{lastWatched.subjectName} • {Math.round(lastWatched.progressPct || 0)}%</p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedLessonId(lastWatched.videoId)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-[#D62927] text-white text-sm font-semibold hover:bg-[#b8201e] shrink-0"
          >
            <PlayCircle className="h-4 w-4" />
            <span>{ui.resume}</span>
          </button>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2" role="tablist" aria-label="Video class categories">
        {(
          [
            { id: 'all', label: `All (${allLessons.length})` },
            {
              id: 'free',
              label: `Free Classes (${allLessons.filter((l) => l.accessTier === 'free').length})`,
            },
            {
              id: 'premium',
              label: `Premium (${allLessons.filter((l) => l.accessTier === 'premium').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={categoryTab === tab.id}
            onClick={() => setCategoryTab(tab.id)}
            className={cn(
              'min-h-[40px] px-3.5 rounded-lg text-sm font-semibold border transition-colors',
              categoryTab === tab.id
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search Bar & Exam/Language Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(['ALL', 'MTS', 'POSTMAN', 'PA'] as const).map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setExamFilter(ex)}
            className={cn(
              'min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors',
              examFilter === ex ? 'bg-[#D62927] text-white border-[#D62927]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            )}
          >
            {ex === 'ALL' ? 'All Exams' : ex}
          </button>
        ))}
        <span className="h-4 w-px bg-slate-200 mx-1 hidden sm:inline-block" />
        {(['ALL', 'English', 'Tamil', 'Hindi'] as const).map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => setLangFilter(lang)}
            className={cn(
              'min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors',
              langFilter === lang ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            )}
          >
            {lang === 'ALL' ? 'All Languages' : lang}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={ui.searchPlaceholder}
          className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#D62927]/30"
        />
      </div>

      {/* Lesson Cards */}
      {filteredLessons.length === 0 ? (
        <div className="p-8 rounded-xl bg-white border border-slate-200 text-center space-y-2">
          <Video className="h-8 w-8 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-[#0F172A]">No video classes found</p>
          <p className="text-sm text-slate-600">Try a different search keyword or switch category.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLessons.map((lesson) => {
            const locked = !hasLessonVideoAccess(lesson);
            const prog = progressMap[lesson.id];
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setSelectedLessonId(lesson.id)}
                className="text-left rounded-xl bg-white border border-slate-200 hover:border-[#D62927]/50 overflow-hidden flex flex-col transition-colors"
              >
                <div className="relative aspect-video w-full bg-[#0F172A]">
                  {lesson.thumbnailUrl ? (
                    <>
                      <Image
                        src={lesson.thumbnailUrl}
                        alt={lesson.title}
                        fill
                        className="object-cover"
                      />
                      <span
                        className={cn(
                          'absolute top-2.5 left-2.5 z-10 text-[11px] font-bold px-2 py-0.5 rounded uppercase',
                          lesson.accessTier === 'free'
                            ? 'bg-[#15803D] text-white'
                            : 'bg-[#E8B529] text-[#0F172A]'
                        )}
                      >
                        {lesson.accessTier === 'free' ? 'Free' : 'Premium'}
                      </span>
                    </>
                  ) : (
                    <div className="absolute inset-0 flex flex-col justify-between p-3.5 text-left text-white bg-gradient-to-br from-[#0F172A] via-slate-900 to-[#1e293b]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              'shrink-0 text-[10px] font-bold px-2 py-0.5 rounded uppercase',
                              lesson.accessTier === 'free'
                                ? 'bg-[#15803D] text-white'
                                : 'bg-[#E8B529] text-[#0F172A]'
                            )}
                          >
                            {lesson.accessTier === 'free' ? 'Free' : 'Premium'}
                          </span>
                          <span className="text-[10px] font-bold tracking-wider uppercase text-slate-300 truncate">
                            ANJALKARAN ACADEMY
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[#E8B529] shrink-0">{lesson.episodeId}</span>
                      </div>
                      <div className="space-y-0.5 pr-10">
                        <p className="text-[11px] font-semibold text-red-300 truncate">{lesson.subjectName}</p>
                        <p className="text-sm font-bold leading-snug line-clamp-2 text-white">{lesson.title}</p>
                      </div>
                    </div>
                  )}

                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                    {locked ? (
                      <div className="h-11 w-11 rounded-full bg-black/70 text-[#E8B529] flex items-center justify-center">
                        <Lock className="h-5 w-5" />
                      </div>
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-[#D62927]/95 text-white flex items-center justify-center">
                        <PlayCircle className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#D62927]">{lesson.subjectName}</p>
                    <h2 className="text-base font-bold text-[#0F172A] leading-snug line-clamp-2">
                      {lesson.title}
                    </h2>
                    <p className="text-xs text-slate-600 line-clamp-2">{lesson.description}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {Object.keys(lesson.variants || {}).map((lang) => (
                        <span key={lang} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {lang}
                        </span>
                      ))}
                    </div>
                    <span className="shrink-0 text-slate-500 flex items-center gap-1">
                      {prog?.completed && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {ui.completed}
                        </span>
                      )}
                      <span>{Math.max(1, Math.round((Object.values(lesson.variants || {})[0]?.durationSeconds || 600) / 60))} min</span>
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function VideoClassesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-64 w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
        </div>
      }
    >
      <VideoClassesContent />
    </React.Suspense>
  );
}
