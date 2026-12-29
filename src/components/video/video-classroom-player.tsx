"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Play,
  RotateCcw,
  RotateCw,
  Maximize2,
  Minimize2,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Crown,
  Wifi,
  Subtitles,
  FileText,
  PlayCircle,
  MessageSquare,
  Plus,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDashboard, type SupportedLanguage } from '@/context/dashboard-context';
import type { AcademyLesson, VideoNote } from '@/lib/types-v2';
import { cn, checkIsPro, getMembershipSummary } from '@/lib/utils';

const PLAYBACK_SPEEDS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
const LANGUAGES: { value: SupportedLanguage; label: string }[] = [
  { value: 'English', label: 'English' },
  { value: 'Tamil', label: 'தமிழ்' },
  { value: 'Hindi', label: 'हिन्दी' },
];

interface VideoClassroomPlayerProps {
  lesson: AcademyLesson;
  onPrevLesson?: () => void;
  onNextLesson?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function VideoClassroomPlayer({
  lesson,
  onPrevLesson,
  onNextLesson,
  hasPrev,
  hasNext,
}: VideoClassroomPlayerProps) {
  const {
    user,
    userData,
    preferredLanguage,
    setPreferredLanguage,
    lowDataMode,
    setLowDataMode,
    setHideBottomNav,
  } = useDashboard();

  const lessonExams = Array.isArray(lesson.examCategories) && lesson.examCategories.length > 0
    ? lesson.examCategories
    : [userData?.examCategory || 'MTS'];
  const examMemberships = lessonExams.map((ex) => getMembershipSummary(userData as any, ex));
  const membership = examMemberships.find((m) => m.hasVideoAccess) || examMemberships[0];
  const canAccess = lesson.accessTier === 'free' || membership.hasVideoAccess;

  const availableLanguages = (Object.keys(lesson.variants) as SupportedLanguage[]).filter((l) => {
    const v = lesson.variants[l];
    return Boolean(v) && (!v?.status || v.status === 'PUBLISHED');
  });
  const activeLanguage: SupportedLanguage = lesson.variants[preferredLanguage]
    ? preferredLanguage
    : availableLanguages[0] || 'English';

  const variant = lesson.variants[activeLanguage];

  const [speed, setSpeed] = useState<number>(1.0);
  const [captionsOn, setCaptionsOn] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackInfo, setPlaybackInfo] = useState<{
    provider?: string;
    playbackUrl: string;
    captionsUrl?: string;
    expiresAt?: string;
    watermarkLabel: string;
    isStagingMock: boolean;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notes, setNotes] = useState<VideoNote[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [activeTab, setActiveTab] = useState<'chapters' | 'notes' | 'resources'>('chapters');
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedSecRef = useRef<number>(0);
  const resumePosRef = useRef<number>(0);
  const wasPlayingRef = useRef<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Hide mobile bottom nav during expanded/fullscreen playback
  useEffect(() => {
    setHideBottomNav(isExpanded);
    return () => setHideBottomNav(false);
  }, [isExpanded, setHideBottomNav]);

  const lastServerSyncRef = useRef<number>(0);

  // Load user-scoped saved progress & personal notes for this lesson (isolated per uid)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setCurrentTime(0);
      setIsCompleted(false);
      setNotes([]);
      return;
    }
    try {
      const savedProgress = JSON.parse(
        localStorage.getItem(`anjalkaran_vprog_${uid}_${lesson.id}`) || 'null'
      );
      if (savedProgress) {
        setCurrentTime(savedProgress.seconds || 0);
        setIsCompleted(Boolean(savedProgress.completed));
      } else {
        setCurrentTime(0);
        setIsCompleted(false);
      }

      const savedNotes: VideoNote[] = JSON.parse(
        localStorage.getItem(`anjalkaran_vnotes_${uid}_${lesson.id}`) || '[]'
      );
      setNotes(Array.isArray(savedNotes) ? savedNotes : []);
    } catch {
      // Ignore storage errors
    }

    let active = true;
    user.getIdToken().then((idToken) =>
      fetch('/api/video/progress', { headers: { Authorization: `Bearer ${idToken}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.ok) return;
          const serverProg = data.progressByLesson?.[lesson.id];
          if (serverProg) {
            setCurrentTime((prev) => (prev > 0 ? prev : Number(serverProg.seconds || 0)));
            setIsCompleted((prev) => prev || Boolean(serverProg.completed));
          }
        })
        .catch(() => {})
    ).catch(() => {});
    return () => { active = false; };
  }, [lesson.id, user?.uid]);

  // Persist user-scoped Continue Learning pointer & throttled server-side playback progress
  const persistProgress = (seconds: number, completed: boolean) => {
    const uid = user?.uid;
    if (!uid) return;
    const duration = variant?.durationSeconds || 600;
    const progressPct = completed ? 100 : Math.min(99, Math.round((seconds / duration) * 100));
    const now = Date.now();
    try {
      localStorage.setItem(
        `anjalkaran_vprog_${uid}_${lesson.id}`,
        JSON.stringify({ seconds, completed, progressPct, updatedAt: now })
      );
      localStorage.setItem(
        `anjalkaran_last_video_${uid}`,
        JSON.stringify({
          videoId: lesson.id,
          title: lesson.title,
          subjectName: lesson.subjectName,
          language: activeLanguage,
          progressPct,
          updatedAt: now,
        })
      );
    } catch {
      // Ignore storage errors
    }

    // Throttled server-side sync (every 10s or immediately on completion)
    if (completed || now - lastServerSyncRef.current >= 10_000) {
      lastServerSyncRef.current = now;
      user.getIdToken().then((idToken) =>
        fetch('/api/video/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            lessonId: lesson.id,
            seconds,
            completed,
            progressPct,
            clientUpdatedAtMs: now,
            language: activeLanguage,
            examCategory: lessonExams[0] || userData?.examCategory || 'MTS',
            title: lesson.title,
            subjectName: lesson.subjectName,
          }),
        })
      ).catch(() => {});
    }
  };

  // Request signed playback token from backend (with automatic pre-expiry renewal & position preservation)
  useEffect(() => {
    let active = true;
    const authorize = async () => {
      if (!variant || !user?.uid || !canAccess) {
        setPlaybackInfo(null);
        return;
      }
      if (videoRef.current) {
        resumePosRef.current = Math.floor(videoRef.current.currentTime || currentTime);
        wasPlayingRef.current = !videoRef.current.paused;
      }
      setAuthError(null);
      try {
        let deviceId = 'web-device';
        try {
          deviceId = localStorage.getItem('anjalkaran_device_id') || '';
          if (!deviceId) {
            deviceId = `dev-${Math.random().toString(36).slice(2, 10)}`;
            localStorage.setItem('anjalkaran_device_id', deviceId);
          }
        } catch {
          // Ignore
        }

        const activeAssetId =
          lowDataMode && (variant as any)?.lowDataAssetId
            ? (variant as any).lowDataAssetId
            : variant.providerAssetId;
        const idToken = await user.getIdToken();
        const res = await fetch('/api/video/playback-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            userId: user.uid,
            lessonId: lesson.id,
            assetId: activeAssetId,
            provider: variant.provider,
            accessTier: lesson.accessTier,
            examCategory: userData?.examCategory || 'MTS',
            deviceId,
          }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok || !data.authorized) {
          setAuthError(data.error || 'Unable to load video stream.');
          setPlaybackInfo(null);
        } else {
          setPlaybackInfo({
            provider: data.provider || variant.provider,
            playbackUrl: data.playbackUrl,
            captionsUrl: data.captionsUrl,
            expiresAt: data.expiresAt,
            watermarkLabel: data.watermarkLabel,
            isStagingMock: Boolean(data.isStagingMock),
          });
          persistProgress(currentTime, isCompleted);
        }
      } catch {
        if (active) setAuthError('Network error while authorizing video playback.');
      }
    };
    authorize();
    const timer = timerRef.current;
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, [lesson.id, variant?.providerAssetId, variant?.provider, user?.uid, canAccess, lowDataMode, refreshNonce]);

  // Automatic pre-expiry signed URL renewal during long playback sessions
  useEffect(() => {
    if (!playbackInfo?.expiresAt) return;
    const expMs = new Date(playbackInfo.expiresAt).getTime();
    if (!Number.isFinite(expMs)) return;
    const delayMs = Math.max(15_000, expMs - Date.now() - 45_000);
    const id = setTimeout(() => {
      setRefreshNonce((n) => n + 1);
    }, delayMs);
    return () => clearTimeout(id);
  }, [playbackInfo?.expiresAt]);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setPreferredLanguage(nextLang);
    // Map to nearest chapter when switching languages (durations may differ)
    const nextVariant = lesson.variants[nextLang];
    if (variant?.chapters?.length && nextVariant?.chapters?.length) {
      let currentChapIdx = 0;
      variant.chapters.forEach((c, idx) => {
        if (currentTime >= c.seconds) currentChapIdx = idx;
      });
      const mapped = nextVariant.chapters[currentChapIdx];
      if (mapped) setCurrentTime(mapped.seconds);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    const note: VideoNote = {
      id: `${Date.now()}`,
      videoId: lesson.id,
      timestampSeconds: currentTime,
      text: newNoteText.trim(),
      createdAt: Date.now(),
    };
    const next = [note, ...notes];
    setNotes(next);
    setNewNoteText('');
    try {
      if (user?.uid) localStorage.setItem(`anjalkaran_vnotes_${user.uid}_${lesson.id}`, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleDeleteNote = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    try {
      if (user?.uid) localStorage.setItem(`anjalkaran_vnotes_${user.uid}_${lesson.id}`, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const toggleCompleted = () => {
    const next = !isCompleted;
    setIsCompleted(next);
    persistProgress(currentTime, next);
  };

  return (
    <div className={cn('space-y-4', isExpanded && 'fixed inset-0 z-50 bg-[#0F172A] p-4 overflow-y-auto')}>
      {/* Responsive 16:9 Player Frame */}
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-[#0F172A] border border-slate-800">
        {!canAccess ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-[#0F172A] space-y-3">
            <div className="h-12 w-12 rounded-full bg-[#E8B529]/20 text-[#E8B529] flex items-center justify-center">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold">
              {membership.isExpired ? 'Subscription Expired — Premium Protected Class' : 'Premium Protected Class'}
            </h3>
            <p className="text-sm text-slate-300 max-w-md">
              {membership.isExpired
                ? `Your previous subscription ended on ${membership.validUntilLabel}. Renew to continue watching protected ${lesson.subjectName} classes.`
                : `Upgrade to Premium — Video + Test Series to watch this protected ${lesson.subjectName} class in English, Tamil, and Hindi.`}
            </p>
            <Button asChild className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
              <Link href="/dashboard/upgrade">
                <Crown className="h-4 w-4 mr-2 text-[#E8B529]" />
                {membership.isExpired ? 'Renew to Continue' : 'View Plans & Upgrade'}
              </Link>
            </Button>
          </div>
        ) : authError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-2">
            <p className="text-base font-semibold">{authError}</p>
            <Button asChild variant="outline" className="text-[#0F172A] bg-white">
              <Link href="/dashboard/upgrade">Check Membership</Link>
            </Button>
          </div>
        ) : playbackInfo && variant?.provider === 'youtube' ? (
          <iframe
            className="w-full h-full"
            src={`${playbackInfo.playbackUrl}&start=${Math.floor(currentTime)}`}
            title={lesson.title}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : playbackInfo && playbackInfo.isStagingMock ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-slate-900 space-y-3">
            <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#E8B529]/20 text-[#E8B529] inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Protected Stream Ready (Staging Mock Provider)
            </span>
            <p className="text-base font-bold max-w-md">{lesson.title}</p>
            <p className="text-xs text-slate-300 max-w-md">
              Signed playback authorized for {activeLanguage} • Episode {lesson.episodeId} • Speed {speed}x •{' '}
              {lowDataMode ? 'Low-Data 360p' : 'Auto Adaptive Quality'}
              {captionsOn ? ' • Captions ON' : ''}
            </p>
            <p className="text-xs font-mono text-slate-400">
              Position: {formatSeconds(currentTime)} / {formatSeconds(variant?.durationSeconds || 600)}
            </p>
            {/* Discreet dynamic masked watermark */}
            <div
              aria-hidden="true"
              className="absolute bottom-3 right-3 text-[11px] font-mono text-white/35 select-none pointer-events-none"
            >
              {playbackInfo.watermarkLabel}
            </div>
          </div>
        ) : playbackInfo && playbackInfo.provider === 'cloudflare_r2' ? (
          <>
            <video
              ref={videoRef}
              src={playbackInfo.playbackUrl}
              controls
              controlsList="nodownload"
              disablePictureInPicture
              playsInline
              preload="metadata"
              crossOrigin="anonymous"
              className="w-full h-full bg-black object-contain"
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                vid.playbackRate = speed;
                const targetPos = resumePosRef.current > 1 ? resumePosRef.current : currentTime;
                if (targetPos > 1 && targetPos < (vid.duration || Infinity) - 2) {
                  vid.currentTime = targetPos;
                }
                if (wasPlayingRef.current) {
                  wasPlayingRef.current = false;
                  vid.play().catch(() => {});
                }
              }}
              onTimeUpdate={(e) => {
                const sec = Math.floor(e.currentTarget.currentTime);
                setCurrentTime(sec);
                if (Math.abs(sec - lastSavedSecRef.current) >= 10) {
                  lastSavedSecRef.current = sec;
                  persistProgress(sec, isCompleted);
                }
              }}
              onPause={(e) => {
                const sec = Math.floor(e.currentTarget.currentTime);
                lastSavedSecRef.current = sec;
                persistProgress(sec, isCompleted);
              }}
            >
              {(playbackInfo?.captionsUrl || variant?.captionsUrl) && (
                <track
                  kind="subtitles"
                  src={playbackInfo?.captionsUrl || variant?.captionsUrl}
                  label={activeLanguage}
                  default={captionsOn}
                />
              )}
            </video>
            {lesson.accessTier === 'premium' && (
              <div
                aria-hidden="true"
                className="absolute top-3 right-3 text-[11px] font-mono text-white/40 bg-black/25 px-1.5 py-0.5 rounded select-none pointer-events-none"
              >
                {playbackInfo.watermarkLabel}
              </div>
            )}
          </>
        ) : playbackInfo ? (
          <>
            <iframe
              className="w-full h-full"
              src={playbackInfo.playbackUrl}
              title={lesson.title}
              allow="accelerometer; gyroscope; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
            {lesson.accessTier === 'premium' && (
              <div
                aria-hidden="true"
                className="absolute top-3 right-3 text-[11px] font-mono text-white/35 select-none pointer-events-none"
              >
                {playbackInfo.watermarkLabel}
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-slate-300 text-sm">
            Authorizing playback...
          </div>
        )}
      </div>

      {/* Player Controls Bar (Touch-Friendly) */}
      <div className={cn('p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2', isExpanded ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-[#0F172A]')}>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const t = Math.max(0, currentTime - 10);
              setCurrentTime(t);
              if (videoRef.current) videoRef.current.currentTime = t;
              persistProgress(t, isCompleted);
            }}
            className="min-h-[40px] px-2.5 text-xs font-semibold"
            aria-label="Rewind 10 seconds"
          >
            <RotateCcw className="h-4 w-4 mr-1" />
            -10s
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const t = currentTime + 10;
              setCurrentTime(t);
              persistProgress(t, isCompleted);
            }}
            className="min-h-[40px] px-2.5 text-xs font-semibold"
            aria-label="Forward 10 seconds"
          >
            +10s
            <RotateCw className="h-4 w-4 ml-1" />
          </Button>

          {/* Playback Speed */}
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-[#0F172A] text-xs font-semibold"
          >
            {PLAYBACK_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant={lowDataMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => setLowDataMode(!lowDataMode)}
            className={cn('min-h-[40px] px-2.5 text-xs font-semibold', lowDataMode && 'bg-[#0F172A] text-white')}
          >
            <Wifi className="h-3.5 w-3.5 mr-1" />
            {lowDataMode ? 'Low Data ON' : 'Auto Quality'}
          </Button>

          <Button
            type="button"
            variant={captionsOn ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCaptionsOn(!captionsOn)}
            className={cn('min-h-[40px] px-2.5 text-xs font-semibold', captionsOn && 'bg-[#0F172A] text-white')}
            aria-label="Toggle captions"
          >
            <Subtitles className="h-3.5 w-3.5 mr-1" />
            CC
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={isCompleted ? 'default' : 'outline'}
            size="sm"
            onClick={toggleCompleted}
            className={cn(
              'min-h-[40px] px-3 text-xs font-semibold',
              isCompleted && 'bg-[#15803D] hover:bg-[#15803D]/90 text-white'
            )}
          >
            <CheckCircle2 className="h-4 w-4 mr-1" />
            {isCompleted ? 'Completed' : 'Mark Complete'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-label={isExpanded ? 'Exit full screen' : 'Expand player'}
            className="min-h-[40px] px-2.5"
          >
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Lesson Details + Language Switcher + Prev/Next */}
      {!isExpanded && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#D62927] uppercase">{lesson.subjectName}</span>
                <span className="text-xs font-mono text-slate-500">{lesson.episodeId}</span>
                <span
                  className={cn(
                    'text-[11px] font-bold px-2 py-0.5 rounded uppercase',
                    lesson.accessTier === 'free'
                      ? 'bg-emerald-50 text-[#15803D]'
                      : 'bg-[#E8B529]/25 text-[#0F172A]'
                  )}
                >
                  {lesson.accessTier === 'free' ? 'Free Class' : 'Premium'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] leading-snug">
                {lesson.title}
              </h2>
              {lesson.description && (
                <p className="text-sm text-slate-600">{lesson.description}</p>
              )}
            </div>
          </div>

          {/* Language Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Language:</span>
            {LANGUAGES.map((lang) => {
              const exists = Boolean(lesson.variants[lang.value]);
              return (
                <button
                  key={lang.value}
                  type="button"
                  disabled={!exists}
                  onClick={() => handleLanguageChange(lang.value)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-semibold border transition-colors',
                    activeLanguage === lang.value
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : exists
                      ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      : 'bg-slate-50 text-slate-400 border-slate-100 cursor-not-allowed'
                  )}
                >
                  {lang.label} {!exists && '(Soon)'}
                </button>
              );
            })}
          </div>

          {/* Lesson Navigation */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              disabled={!hasPrev}
              onClick={onPrevLesson}
              className="min-h-[44px] rounded-xl text-sm font-semibold"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!hasNext}
              onClick={onNextLesson}
              className="min-h-[44px] rounded-xl text-sm font-semibold"
            >
              Next Class
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Chapters, Timestamped Notes & Related Practice Tabs */}
      {!isExpanded && (
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-200">
            {(
              [
                { id: 'chapters', label: 'Chapters' },
                { id: 'notes', label: `My Notes (${notes.length})` },
                { id: 'resources', label: 'Practice & PDF' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'min-h-[48px] text-sm font-semibold border-b-2 transition-colors',
                  activeTab === tab.id
                    ? 'border-[#D62927] text-[#D62927] bg-[#FCE8E9]/30'
                    : 'border-transparent text-slate-600 hover:text-[#0F172A]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {activeTab === 'chapters' && (
              <div className="space-y-2">
                {variant?.chapters && variant.chapters.length > 0 ? (
                  variant.chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setCurrentTime(ch.seconds);
                        persistProgress(ch.seconds, isCompleted);
                      }}
                      className="w-full min-h-[48px] px-3 py-2 rounded-lg bg-[#F8FAFC] hover:bg-[#FCE8E9]/50 flex items-center justify-between gap-3 text-left"
                    >
                      <span className="text-sm font-medium text-[#0F172A]">{ch.label}</span>
                      <span className="text-xs font-mono font-semibold text-[#D62927] shrink-0">
                        {formatSeconds(ch.seconds)}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-slate-600">
                    Chapter timestamps will appear here once added for this lesson.
                  </p>
                )}
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-3">
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder={`Add a note at ${formatSeconds(currentTime)}...`}
                    className="flex-1 h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#D62927]/30"
                  />
                  <Button type="submit" className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e]">
                    <Plus className="h-4 w-4" />
                  </Button>
                </form>

                {notes.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Save timestamped notes while watching so you can revise quickly before your exam.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {notes.map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100 flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => setCurrentTime(n.timestampSeconds)}
                            className="text-xs font-mono font-bold text-[#D62927] hover:underline"
                          >
                            {formatSeconds(n.timestampSeconds)}
                          </button>
                          <p className="text-sm text-[#0F172A]">{n.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n.id)}
                          aria-label="Delete note"
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'resources' && (
              <div className="grid sm:grid-cols-3 gap-2.5">
                <Link
                  href="/dashboard/syllabus"
                  className="min-h-[52px] p-3 rounded-xl border border-slate-200 hover:border-[#D62927]/40 flex items-center gap-2.5 text-sm font-semibold text-[#0F172A]"
                >
                  <PlayCircle className="h-5 w-5 text-blue-600 shrink-0" />
                  <span>Practice MCQs</span>
                </Link>
                <Link
                  href="/dashboard/study-material"
                  className="min-h-[52px] p-3 rounded-xl border border-slate-200 hover:border-[#D62927]/40 flex items-center gap-2.5 text-sm font-semibold text-[#0F172A]"
                >
                  <FileText className="h-5 w-5 text-[#15803D] shrink-0" />
                  <span>Revision Notes</span>
                </Link>
                <Link
                  href={`/dashboard/q-and-a?topic=${encodeURIComponent(lesson.title)}&ts=${Math.floor(currentTime)}`}
                  className="min-h-[52px] p-3 rounded-xl border border-slate-200 hover:border-[#D62927]/40 flex items-center gap-2.5 text-sm font-semibold text-[#0F172A]"
                >
                  <MessageSquare className="h-5 w-5 text-[#D62927] shrink-0" />
                  <span>Ask a Doubt</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
