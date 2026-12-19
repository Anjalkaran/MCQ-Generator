"use client";

import React, { useState, useEffect } from 'react';
import {
  Video,
  Plus,
  Upload,
  CheckCircle2,
  Eye,
  Archive,
  Send,
  AlertTriangle,
  FileJson,
  Trash2,
  Clock,
  ChevronRight,
  ChevronLeft,
  Loader2,
} from 'lucide-react';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import type { VideoClass } from '@/lib/types';
import type {
  AcademyLesson,
  ContentLanguage,
  VideoAccessTier,
  VideoProcessingState,
  VideoProviderType,
} from '@/lib/types-v2';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const SAMPLE_MANIFEST = {
  episodeId: 'B-MATH-EP001',
  title: 'BODMAS and Simplification — Masterclass',
  description: 'Complete exam-oriented BODMAS shortcuts and solved departmental examples.',
  examCategories: ['MTS', 'POSTMAN', 'PA'],
  subjectName: 'Basic Arithmetic',
  chapterName: 'Simplification',
  topicId: 'MTS-PB-S2-T1',
  topicName: 'BODMAS',
  accessTier: 'premium',
  permittedPlans: ['premium_30d', 'premium_90d', 'premium_180d', 'premium_365d'],
  officialReference: 'MTS Part B Official Syllabus — Basic Arithmetic',
  assets: {
    EN: { provider: 'cloudflare_stream', assetId: 'cf-b-math-ep001-en', durationSeconds: 780, captions: 'CAPTIONS/en.vtt' },
    TA: { provider: 'cloudflare_stream', assetId: 'cf-b-math-ep001-ta', durationSeconds: 820, captions: 'CAPTIONS/ta.vtt' },
    HI: { provider: 'cloudflare_stream', assetId: 'cf-b-math-ep001-hi', durationSeconds: 800, captions: 'CAPTIONS/hi.vtt' },
    PDF: { revisionNotes: 'PDF/B-MATH-EP001-notes.pdf' },
    QUESTIONS: { topicId: 'MTS-PB-S2-T1', count: 50 },
  },
};

const WIZARD_STEPS = [
  '1. Basic Info',
  '2. Language Assets',
  '3. Resources',
  '4. Access Control',
  '5. Publication',
];

export function VideoClassManagement({ initialVideos }: { initialVideos: VideoClass[] }) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'library' | 'wizard' | 'bulk'>('library');
  const [lessons, setLessons] = useState<AcademyLesson[]>([]);
  const [legacyVideos] = useState<VideoClass[]>(initialVideos || []);
  const [loadingLessons, setLoadingLessons] = useState(true);

  // 5-Step Wizard State
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [episodeId, setEpisodeId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectName, setSubjectName] = useState('Basic Arithmetic');
  const [chapterName, setChapterName] = useState('');
  const [topicId, setTopicId] = useState('MTS-PB-S2-T1');
  const [topicName, setTopicName] = useState('BODMAS');
  const [examCategories, setExamCategories] = useState<('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[]>(['MTS', 'POSTMAN']);
  const [provider, setProvider] = useState<VideoProviderType>('cloudflare_stream');
  const [enAssetId, setEnAssetId] = useState('');
  const [taAssetId, setTaAssetId] = useState('');
  const [hiAssetId, setHiAssetId] = useState('');
  const [chaptersText, setChaptersText] = useState('0:00 Introduction\n3:30 Core Rules\n8:00 Exam Shortcuts');
  const [revisionPdfRef, setRevisionPdfRef] = useState('');
  const [officialReference, setOfficialReference] = useState('');
  const [accessTier, setAccessTier] = useState<VideoAccessTier>('premium');
  const [scheduledAt, setScheduledAt] = useState('');

  // Bulk Manifest Import State
  const [manifestText, setManifestText] = useState(JSON.stringify(SAMPLE_MANIFEST, null, 2));
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors: string[];
    parsed?: any;
  } | null>(null);

  const loadLessons = async () => {
    setLoadingLessons(true);
    try {
      const db = getFirebaseDb();
      if (!db) return;
      const snap = await getDocs(collection(db, 'lessons'));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as AcademyLesson));
      setLessons(list);
    } catch (e) {
      console.error('Failed to load lessons:', e);
    } finally {
      setLoadingLessons(false);
    }
  };

  useEffect(() => {
    loadLessons();
  }, []);

  const parseChapters = (raw: string) => {
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const match = line.match(/^(\d+):(\d{2})\s+(.+)$/);
        if (match) {
          return {
            id: `ch-${idx + 1}`,
            seconds: Number(match[1]) * 60 + Number(match[2]),
            label: match[3].trim(),
          };
        }
        return { id: `ch-${idx + 1}`, seconds: idx * 180, label: line };
      });
  };

  const toggleExamCat = (cat: 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B') => {
    setExamCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSaveLesson = async (publishStatus: VideoProcessingState) => {
    const cleanEp = episodeId.trim().toUpperCase();
    if (!cleanEp || !title.trim()) {
      toast({
        title: 'Required fields missing',
        description: 'Episode ID and Lesson Title are required.',
        variant: 'destructive',
      });
      return;
    }

    // Duplicate episode ID check
    if (lessons.some((l) => l.episodeId.toUpperCase() === cleanEp)) {
      toast({
        title: 'Duplicate Episode ID',
        description: `Episode ${cleanEp} already exists. Use a unique ID or update the existing lesson.`,
        variant: 'destructive',
      });
      return;
    }

    const chapters = parseChapters(chaptersText);
    const variants: AcademyLesson['variants'] = {};
    if (enAssetId.trim()) {
      variants.English = {
        language: 'English',
        provider,
        providerAssetId: enAssetId.trim(),
        chapters,
        revisionPdfId: revisionPdfRef.trim() || undefined,
        status: publishStatus,
      };
    }
    if (taAssetId.trim()) {
      variants.Tamil = {
        language: 'Tamil',
        provider,
        providerAssetId: taAssetId.trim(),
        chapters,
        revisionPdfId: revisionPdfRef.trim() || undefined,
        status: publishStatus,
      };
    }
    if (hiAssetId.trim()) {
      variants.Hindi = {
        language: 'Hindi',
        provider,
        providerAssetId: hiAssetId.trim(),
        chapters,
        revisionPdfId: revisionPdfRef.trim() || undefined,
        status: publishStatus,
      };
    }

    if (Object.keys(variants).length === 0) {
      toast({
        title: 'Add at least one video language asset',
        description: 'Enter an English, Tamil, or Hindi video asset ID in Step 2.',
        variant: 'destructive',
      });
      setStep(1);
      return;
    }

    setSaving(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore not initialized');
      const id = `lesson-${cleanEp.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
      const newLesson: AcademyLesson = {
        id,
        episodeId: cleanEp,
        title: title.trim(),
        description: description.trim(),
        examCategories: examCategories.length > 0 ? examCategories : ['MTS'],
        subjectName: subjectName.trim() || 'General',
        chapterName: chapterName.trim() || undefined,
        topicId: topicId.trim() || undefined,
        topicName: topicName.trim() || undefined,
        accessTier,
        officialReference: officialReference.trim() || undefined,
        status: publishStatus,
        scheduledPublishAt: scheduledAt || undefined,
        variants,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'lessons', id), newLesson);
      setLessons((prev) => [newLesson, ...prev]);
      toast({
        title: `Lesson ${publishStatus === 'PUBLISHED' ? 'Published' : 'Saved as ' + publishStatus}`,
        description: `${cleanEp} — ${newLesson.title}`,
      });
      setEpisodeId('');
      setTitle('');
      setDescription('');
      setEnAssetId('');
      setTaAssetId('');
      setHiAssetId('');
      setStep(0);
      setActiveTab('library');
    } catch (e: any) {
      toast({
        title: 'Failed to save lesson',
        description: e.message || 'Check permissions and try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (lessonId: string, nextStatus: VideoProcessingState) => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await updateDoc(doc(db, 'lessons', lessonId), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, status: nextStatus } : l))
      );
      toast({ title: `Status updated to ${nextStatus}` });
    } catch (e: any) {
      toast({ title: 'Update failed', description: e.message, variant: 'destructive' });
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await deleteDoc(doc(db, 'lessons', lessonId));
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      toast({ title: 'Lesson deleted' });
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e.message, variant: 'destructive' });
    }
  };

  const handleValidateManifest = () => {
    const errors: string[] = [];
    let parsed: any;
    try {
      parsed = JSON.parse(manifestText);
    } catch {
      setValidationResult({ valid: false, errors: ['Invalid JSON syntax.'] });
      return;
    }

    if (!parsed.episodeId || typeof parsed.episodeId !== 'string') {
      errors.push('Missing episodeId (e.g. B-MATH-EP001).');
    } else if (
      lessons.some((l) => l.episodeId.toUpperCase() === parsed.episodeId.trim().toUpperCase())
    ) {
      errors.push(`Duplicate episodeId: ${parsed.episodeId} already exists in library.`);
    }
    if (!parsed.title) errors.push('Missing lesson title.');
    if (!parsed.subjectName) errors.push('Missing subjectName.');
    const assets = parsed.assets || {};
    if (!assets.EN?.assetId && !assets.TA?.assetId && !assets.HI?.assetId) {
      errors.push('At least one language video asset (EN, TA, or HI) is required.');
    }

    setValidationResult({ valid: errors.length === 0, errors, parsed });
  };

  const handleConfirmBulkImport = async () => {
    if (!validationResult?.valid || !validationResult.parsed) return;
    const p = validationResult.parsed;
    setSaving(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore not initialized');
      const ep = String(p.episodeId).trim().toUpperCase();
      const id = `lesson-${ep.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
      const variants: AcademyLesson['variants'] = {};
      const langMap: { key: 'EN' | 'TA' | 'HI'; lang: ContentLanguage }[] = [
        { key: 'EN', lang: 'English' },
        { key: 'TA', lang: 'Tamil' },
        { key: 'HI', lang: 'Hindi' },
      ];
      langMap.forEach(({ key, lang }) => {
        if (p.assets?.[key]?.assetId) {
          variants[lang] = {
            language: lang,
            provider: p.assets[key].provider || 'cloudflare_stream',
            providerAssetId: p.assets[key].assetId,
            durationSeconds: p.assets[key].durationSeconds || 600,
            captionsUrl: p.assets[key].captions,
            status: 'DRAFT',
          };
        }
      });

      const imported: AcademyLesson = {
        id,
        episodeId: ep,
        title: p.title,
        description: p.description || '',
        examCategories: p.examCategories || ['MTS'],
        subjectName: p.subjectName,
        chapterName: p.chapterName,
        topicId: p.topicId,
        topicName: p.topicName,
        accessTier: p.accessTier === 'free' ? 'free' : 'premium',
        permittedPlans: p.permittedPlans,
        officialReference: p.officialReference,
        variants,
        status: 'DRAFT', // Never auto-publish imported assets
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'lessons', id), imported);
      setLessons((prev) => [imported, ...prev]);
      setValidationResult(null);
      toast({
        title: 'Episode Imported as DRAFT',
        description: `${ep} imported safely. Review and publish from the Lessons Library.`,
      });
      setActiveTab('library');
    } catch (e: any) {
      toast({ title: 'Import failed', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Admin Video Management 2.0</h2>
          <p className="text-sm text-slate-600">
            Create trilingual lessons, manage publication workflow, or bulk-import production manifests.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={activeTab === 'library' ? 'default' : 'outline'}
            onClick={() => setActiveTab('library')}
            className={cn('min-h-[42px]', activeTab === 'library' && 'bg-[#0F172A]')}
          >
            <Video className="h-4 w-4 mr-1.5" />
            Library ({lessons.length + legacyVideos.length})
          </Button>
          <Button
            type="button"
            variant={activeTab === 'wizard' ? 'default' : 'outline'}
            onClick={() => setActiveTab('wizard')}
            className={cn('min-h-[42px]', activeTab === 'wizard' && 'bg-[#D62927] hover:bg-[#b8201e]')}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add New Lesson
          </Button>
          <Button
            type="button"
            variant={activeTab === 'bulk' ? 'default' : 'outline'}
            onClick={() => setActiveTab('bulk')}
            className={cn('min-h-[42px]', activeTab === 'bulk' && 'bg-[#0F172A]')}
          >
            <Upload className="h-4 w-4 mr-1.5" />
            Bulk Import
          </Button>
        </div>
      </div>

      {/* TAB 1: LESSONS LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          {loadingLessons ? (
            <div className="p-8 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#D62927]" />
            </div>
          ) : lessons.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
              <p className="font-semibold text-[#0F172A]">No Academy 2.0 structured lessons yet</p>
              <p className="text-sm text-slate-600">
                Use &ldquo;Add New Lesson&rdquo; (5-Step Wizard) or &ldquo;Bulk Import&rdquo; to add trilingual lessons.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {lessons.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[#D62927]">{l.episodeId}</span>
                      <span
                        className={cn(
                          'text-[11px] font-bold px-2 py-0.5 rounded uppercase',
                          l.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-[#15803D]'
                            : l.status === 'ARCHIVED'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-amber-50 text-amber-700'
                        )}
                      >
                        {l.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {l.accessTier === 'free' ? 'Free' : 'Premium'} • {Object.keys(l.variants).join(', ')}
                      </span>
                    </div>
                    <p className="font-bold text-[#0F172A]">{l.title}</p>
                    <p className="text-xs text-slate-600">
                      {l.subjectName} • Exams: {l.examCategories.join(', ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {l.status !== 'PUBLISHED' ? (
                      <Button
                        size="sm"
                        onClick={() => handleStatusChange(l.id, 'PUBLISHED')}
                        className="min-h-[38px] bg-[#15803D] hover:bg-[#15803D]/90"
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        Publish
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(l.id, 'DRAFT')}
                        className="min-h-[38px]"
                      >
                        Unpublish
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusChange(l.id, 'ARCHIVED')}
                      className="min-h-[38px]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteLesson(l.id)}
                      className="min-h-[38px] text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Preserved Legacy Free YouTube Classes */}
          {legacyVideos.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wide">
                Preserved Free YouTube Classes ({legacyVideos.length})
              </h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {legacyVideos.map((v) => (
                  <div key={v.id} className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-sm">
                    <p className="font-semibold text-[#0F172A]">{v.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      YouTube ID: {v.youtubeVideoId} • Free Demo
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 5-STEP ADD NEW LESSON WIZARD */}
      {activeTab === 'wizard' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-5">
          {/* Stepper */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-4">
            {WIZARD_STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={cn(
                  'px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                  step === idx
                    ? 'bg-[#D62927] text-white'
                    : idx < step
                    ? 'bg-emerald-50 text-[#15803D]'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {step === 0 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Episode ID *</label>
                <Input
                  value={episodeId}
                  onChange={(e) => setEpisodeId(e.target.value)}
                  placeholder="e.g. B-MATH-EP002"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Lesson Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Percentage Shortcuts for MTS"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Subject</label>
                <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Topic ID (Syllabus Link)</label>
                <Input value={topicId} onChange={(e) => setTopicId(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Examination Mapping</label>
                <div className="flex flex-wrap gap-2">
                  {(['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleExamCat(cat)}
                      className={cn(
                        'min-h-[38px] px-3 rounded-lg text-xs font-semibold border',
                        examCategories.includes(cat)
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Concise exam-focused summary of this lesson..."
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Video Provider</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as VideoProviderType)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                >
                  <option value="cloudflare_stream">Cloudflare Stream (Protected)</option>
                  <option value="youtube">YouTube (Free Demo Only)</option>
                  <option value="mock_staging">Staging Mock Stream</option>
                </select>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">English Video Asset ID</label>
                  <Input
                    value={enAssetId}
                    onChange={(e) => setEnAssetId(e.target.value)}
                    placeholder="cf-uid-en or youtube-id"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Tamil Video Asset ID</label>
                  <Input
                    value={taAssetId}
                    onChange={(e) => setTaAssetId(e.target.value)}
                    placeholder="cf-uid-ta"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Hindi Video Asset ID</label>
                  <Input
                    value={hiAssetId}
                    onChange={(e) => setHiAssetId(e.target.value)}
                    placeholder="cf-uid-hi"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Chapter Timestamps (one per line, e.g. 0:00 Intro)
                </label>
                <Textarea value={chaptersText} onChange={(e) => setChaptersText(e.target.value)} rows={4} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Revision PDF Reference / ID</label>
                <Input
                  value={revisionPdfRef}
                  onChange={(e) => setRevisionPdfRef(e.target.value)}
                  placeholder="mat-bodmas-1"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Topic Name (MCQ Mapping)</label>
                <Input value={topicName} onChange={(e) => setTopicName(e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Official Departmental Reference</label>
                <Input
                  value={officialReference}
                  onChange={(e) => setOfficialReference(e.target.value)}
                  placeholder="e.g. PO Guide Part I Clause 15 / Directorate Order No."
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700">Access Tier</label>
                <div className="flex gap-3">
                  {(['free', 'premium'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setAccessTier(tier)}
                      className={cn(
                        'flex-1 min-h-[52px] px-4 rounded-xl border text-left',
                        accessTier === tier
                          ? 'border-[#D62927] bg-[#FCE8E9]/50'
                          : 'border-slate-200 bg-white'
                      )}
                    >
                      <p className="text-sm font-bold text-[#0F172A] capitalize">{tier} Class</p>
                      <p className="text-xs text-slate-600">
                        {tier === 'free'
                          ? 'Accessible to all registered students'
                          : 'Requires backend-verified paid entitlement + signed playback'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#0F172A]">Publication Review</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewMode(!previewMode)}
                  >
                    <Eye className="h-4 w-4 mr-1.5" />
                    {previewMode ? 'Hide Student Preview' : 'Preview as Student'}
                  </Button>
                </div>
                <p><strong>Episode:</strong> {episodeId || '(not set)'} — {title || '(not set)'}</p>
                <p><strong>Exams:</strong> {examCategories.join(', ')} | <strong>Access:</strong> {accessTier.toUpperCase()}</p>
                <p>
                  <strong>Languages Ready:</strong>{' '}
                  {[enAssetId && 'English', taAssetId && 'Tamil', hiAssetId && 'Hindi'].filter(Boolean).join(', ') || 'None'}
                </p>
              </div>

              {previewMode && (
                <div className="p-4 rounded-xl border-2 border-[#D62927]/30 bg-white space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#D62927]">Student Card Preview</span>
                  <p className="text-base font-bold text-[#0F172A]">{title || 'Untitled Lesson'}</p>
                  <p className="text-xs text-slate-600">{subjectName} • {episodeId}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Schedule Publish (Optional)</label>
                <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => handleSaveLesson('DRAFT')}
                  className="min-h-[44px]"
                >
                  Save Draft
                </Button>
                {scheduledAt && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => handleSaveLesson('SCHEDULED')}
                    className="min-h-[44px]"
                  >
                    <Clock className="h-4 w-4 mr-1.5" />
                    Schedule
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveLesson('PUBLISHED')}
                  className="min-h-[44px] bg-[#15803D] hover:bg-[#15803D]/90 text-white"
                >
                  <Send className="h-4 w-4 mr-1.5" />
                  Publish Lesson
                </Button>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="min-h-[42px]"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            {step < WIZARD_STEPS.length - 1 && (
              <Button
                type="button"
                onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
                className="min-h-[42px] bg-[#0F172A]"
              >
                Next Step
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BULK EPISODE IMPORT (manifest.json) */}
      {activeTab === 'bulk' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                <FileJson className="h-5 w-5 text-[#D62927]" />
                Production Bulk Import Manifest
              </h3>
              <p className="text-xs text-slate-600">
                Paste or upload `manifest.json` from Anjalkaran Video Production (`EN/TA/HI/PDF/QUESTIONS`). Assets always import as DRAFT first.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setManifestText(JSON.stringify(SAMPLE_MANIFEST, null, 2));
                setValidationResult(null);
              }}
            >
              Load Sample B-MATH-EP001
            </Button>
          </div>

          <Textarea
            value={manifestText}
            onChange={(e) => {
              setManifestText(e.target.value);
              setValidationResult(null);
            }}
            rows={14}
            className="font-mono text-xs"
          />

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleValidateManifest} className="min-h-[44px]">
              Validate Manifest
            </Button>
            {validationResult?.valid && (
              <Button
                type="button"
                disabled={saving}
                onClick={handleConfirmBulkImport}
                className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] text-white"
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                Confirm &amp; Import as Draft
              </Button>
            )}
          </div>

          {validationResult && (
            <div
              className={cn(
                'p-4 rounded-xl border text-sm',
                validationResult.valid
                  ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                  : 'bg-red-50 border-red-200 text-red-700'
              )}
            >
              {validationResult.valid ? (
                <p className="font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Manifest valid! Ready to import {validationResult.parsed.episodeId} as DRAFT.
                </p>
              ) : (
                <div className="space-y-1">
                  <p className="font-semibold flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Validation failed:
                  </p>
                  <ul className="list-disc pl-5 text-xs space-y-0.5">
                    {validationResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
