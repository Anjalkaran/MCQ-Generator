"use client";

import React, { useState, useEffect, useMemo } from 'react';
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
  Search,
  Edit3,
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
import { MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT } from '@/lib/exam-blueprints';
import {
  validateEpisodeImport,
  buildFirestoreDraftLesson,
  type EpisodeValidationReport,
  type EpisodeUpdateKind,
} from '@/lib/content-import/episode-schema';

const CATALOG_SUBJECTS_AND_TOPICS = (() => {
  const subjects = new Set<string>();
  const topics: { id: string; name: string; subject: string }[] = [];
  const seenTopicIds = new Set<string>();
  for (const bp of [MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT]) {
    for (const part of bp.parts || []) {
      for (const sec of part.sections || []) {
        subjects.add(sec.sectionName);
        for (const t of sec.topics || []) {
          if (!seenTopicIds.has(t.id)) {
            seenTopicIds.add(t.id);
            topics.push({ id: t.id, name: t.name, subject: sec.sectionName });
          }
        }
      }
    }
  }
  return { subjects: Array.from(subjects), topics };
})();

const SAMPLE_MANIFEST = {
  episodeId: 'A-EP001',
  title: 'Organisation of the Department of Posts',
  description:
    'Complete pilot episode covering Postal Services Board, Circles, Regions, Divisions, and administrative hierarchy of India Post.',
  examCategories: ['MTS', 'POSTMAN', 'PA'],
  subjectName: 'Post Office Guide Part I',
  chapterName: 'Organisation of the Department',
  topicId: 'MTS-PA-S1-T1',
  topicName: 'Organization of the Department',
  accessTier: 'premium',
  initialStatus: 'DRAFT',
  permittedPlans: ['premium_30d', 'premium_90d', 'premium_180d', 'premium_365d'],
  officialReference: 'Post Office Guide Part I — Clauses 1–5; India Post Administrative Manual',
  assets: {
    EN: { provider: 'cloudflare_stream', assetId: 'pending-a-ep001-en', durationSeconds: 900, captions: 'CAPTIONS/en.vtt', thumbnail: 'THUMBNAILS/a-ep001-en.jpg' },
    TA: { provider: 'cloudflare_stream', assetId: 'pending-a-ep001-ta', durationSeconds: 940, captions: 'CAPTIONS/ta.vtt', thumbnail: 'THUMBNAILS/a-ep001-ta.jpg' },
    HI: { provider: 'cloudflare_stream', assetId: 'pending-a-ep001-hi', durationSeconds: 920, captions: 'CAPTIONS/hi.vtt', thumbnail: 'THUMBNAILS/a-ep001-hi.jpg' },
    SHORTS: { count: 9, languages: ['EN', 'TA', 'HI'], thumbnailsCount: 9 },
    PDF: { revisionNotes: 'PDF/A-EP001-revision-notes.pdf', detailedNotes: 'PDF/A-EP001-detailed-guide.pdf' },
    QUESTIONS: { topicId: 'MTS-PA-S1-T1', count: 20, type: 'model_questions' },
  },
};

const WIZARD_STEPS = [
  '1. Lesson Info',
  '2. Videos & Languages',
  '3. Study Resources',
  '4. Access Control',
  '5. Review & Publish',
];

/**
 * Defensive normalizer to guarantee incomplete or partially migrated Firestore
 * lesson records NEVER crash the Admin Video Library with `Cannot convert undefined or null to object`.
 */
export function normalizeLessonRecord(id: string, raw: any): AcademyLesson & { isIncomplete: boolean } {
  const safeObj = raw && typeof raw === 'object' ? raw : {};
  const variantsObj =
    safeObj.variants && typeof safeObj.variants === 'object' && !Array.isArray(safeObj.variants)
      ? safeObj.variants
      : {};
  const examCats = Array.isArray(safeObj.examCategories) && safeObj.examCategories.length > 0
    ? safeObj.examCategories
    : [];
  const languageKeys = Object.keys(variantsObj);

  return {
    id,
    episodeId: typeof safeObj.episodeId === 'string' && safeObj.episodeId.trim() ? safeObj.episodeId.trim() : id.toUpperCase(),
    title: typeof safeObj.title === 'string' && safeObj.title.trim() ? safeObj.title.trim() : 'Untitled Draft Lesson',
    description: typeof safeObj.description === 'string' ? safeObj.description : '',
    examCategories: examCats,
    subjectName: typeof safeObj.subjectName === 'string' && safeObj.subjectName.trim() ? safeObj.subjectName.trim() : 'Unassigned Subject',
    chapterName: typeof safeObj.chapterName === 'string' ? safeObj.chapterName : undefined,
    topicId: typeof safeObj.topicId === 'string' ? safeObj.topicId : undefined,
    topicName: typeof safeObj.topicName === 'string' ? safeObj.topicName : undefined,
    accessTier: safeObj.accessTier === 'free' ? 'free' : 'premium',
    permittedPlans: Array.isArray(safeObj.permittedPlans) ? safeObj.permittedPlans : [],
    thumbnailUrl: typeof safeObj.thumbnailUrl === 'string' ? safeObj.thumbnailUrl : undefined,
    variants: variantsObj,
    relatedMaterialIds: Array.isArray(safeObj.relatedMaterialIds) ? safeObj.relatedMaterialIds : [],
    relatedMcqTopicId: typeof safeObj.relatedMcqTopicId === 'string' ? safeObj.relatedMcqTopicId : undefined,
    officialReference: typeof safeObj.officialReference === 'string' ? safeObj.officialReference : undefined,
    status: (safeObj.status as VideoProcessingState) || 'DRAFT',
    scheduledPublishAt: typeof safeObj.scheduledPublishAt === 'string' ? safeObj.scheduledPublishAt : undefined,
    createdAt: typeof safeObj.createdAt === 'string' ? safeObj.createdAt : undefined,
    updatedAt: typeof safeObj.updatedAt === 'string' ? safeObj.updatedAt : undefined,
    isIncomplete: languageKeys.length === 0 || examCats.length === 0,
  };
}

export function VideoClassManagement({ initialVideos }: { initialVideos: VideoClass[] }) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'library' | 'wizard' | 'bulk'>('library');
  const [lessons, setLessons] = useState<(AcademyLesson & { isIncomplete?: boolean })[]>([]);
  const [legacyVideos] = useState<VideoClass[]>(Array.isArray(initialVideos) ? initialVideos : []);
  const [loadingLessons, setLoadingLessons] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Library search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [examFilter, setExamFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // 5-Step Wizard State
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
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
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [chaptersText, setChaptersText] = useState('0:00 Introduction\n3:30 Core Rules\n8:00 Exam Shortcuts');
  const [revisionPdfRef, setRevisionPdfRef] = useState('');
  const [officialReference, setOfficialReference] = useState('');
  const [accessTier, setAccessTier] = useState<VideoAccessTier>('premium');
  const [scheduledAt, setScheduledAt] = useState('');

  // Bulk Manifest Import State (Stage 6 BRAG Studio & Versioned Schema v2.0)
  const [manifestText, setManifestText] = useState(JSON.stringify(SAMPLE_MANIFEST, null, 2));
  const [bulkTopicId, setBulkTopicId] = useState('MTS-PA-S1-T1');
  const [bulkCourseIds, setBulkCourseIds] = useState<('MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B')[]>(['MTS', 'POSTMAN', 'PA']);
  const [bulkUpdateKind, setBulkUpdateKind] = useState<EpisodeUpdateKind>('initial_import');
  const [validationReport, setValidationReport] = useState<EpisodeValidationReport | null>(null);

  const loadLessons = async () => {
    setLoadingLessons(true);
    setLoadError(null);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Database not initialized.');
      const snap = await getDocs(collection(db, 'lessons'));
      const list = snap.docs.map((d) => normalizeLessonRecord(d.id, d.data()));
      setLessons(list);
    } catch (e: any) {
      console.error('Failed to load lessons:', e);
      setLoadError(e?.message || 'Unable to load video lessons right now.');
    } finally {
      setLoadingLessons(false);
    }
  };

  useEffect(() => {
    loadLessons();
  }, []);

  const filteredLessons = useMemo(() => {
    return lessons.filter((l) => {
      if (examFilter !== 'ALL' && !(l.examCategories || []).includes(examFilter as any)) return false;
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (l.episodeId || '').toLowerCase().includes(q) ||
          (l.title || '').toLowerCase().includes(q) ||
          (l.subjectName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lessons, examFilter, statusFilter, searchQuery]);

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

  const resetWizard = () => {
    setEditingLessonId(null);
    setEpisodeId('');
    setTitle('');
    setDescription('');
    setSubjectName('Basic Arithmetic');
    setChapterName('');
    setTopicId('MTS-PB-S2-T1');
    setTopicName('BODMAS');
    setExamCategories(['MTS', 'POSTMAN']);
    setEnAssetId('');
    setTaAssetId('');
    setHiAssetId('');
    setUploadNotice(null);
    setStep(0);
    setPreviewMode(false);
  };

  const startEditLesson = (l: AcademyLesson) => {
    const safeVariants = l.variants && typeof l.variants === 'object' ? l.variants : {};
    setEditingLessonId(l.id);
    setEpisodeId(l.episodeId || '');
    setTitle(l.title || '');
    setDescription(l.description || '');
    setSubjectName(l.subjectName || 'Basic Arithmetic');
    setChapterName(l.chapterName || '');
    setTopicId(l.topicId || '');
    setTopicName(l.topicName || '');
    setExamCategories(Array.isArray(l.examCategories) && l.examCategories.length ? l.examCategories : ['MTS']);
    setEnAssetId(safeVariants.English?.providerAssetId || '');
    setTaAssetId(safeVariants.Tamil?.providerAssetId || '');
    setHiAssetId(safeVariants.Hindi?.providerAssetId || '');
    setAccessTier(l.accessTier === 'free' ? 'free' : 'premium');
    setOfficialReference(l.officialReference || '');
    setStep(0);
    setActiveTab('wizard');
  };

  const handleSimulatedFileSelect = (lang: 'EN' | 'TA' | 'HI', fileName?: string) => {
    if (!fileName) return;
    const slug = fileName.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
    const simulatedId = `staging-${slug}-${lang.toLowerCase()}`;
    if (lang === 'EN') setEnAssetId(simulatedId);
    if (lang === 'TA') setTaAssetId(simulatedId);
    if (lang === 'HI') setHiAssetId(simulatedId);
    setUploadNotice(`Local Staging Upload Simulation: "${fileName}" mapped to ${simulatedId}. (Live Cloudflare Stream binary upload activates once credentials are configured.)`);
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

    if (!editingLessonId && lessons.some((l) => (l.episodeId || '').toUpperCase() === cleanEp)) {
      toast({
        title: 'Duplicate Episode ID',
        description: `Episode ${cleanEp} already exists. Use a unique ID or edit the existing lesson.`,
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
        durationSeconds: 780,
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
        durationSeconds: 820,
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
        durationSeconds: 800,
        chapters,
        revisionPdfId: revisionPdfRef.trim() || undefined,
        status: publishStatus,
      };
    }

    if (Object.keys(variants).length === 0) {
      toast({
        title: 'Add at least one video language asset',
        description: 'Select a video file or enter an English, Tamil, or Hindi asset ID in Step 2.',
        variant: 'destructive',
      });
      setStep(1);
      return;
    }

    setSaving(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore not initialized');
      const id = editingLessonId || `lesson-${cleanEp.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;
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

      // Strip undefined keys before Firestore setDoc (Firestore rejects undefined field values)
      const sanitizedLesson = JSON.parse(JSON.stringify(newLesson));
      await setDoc(doc(db, 'lessons', id), sanitizedLesson, { merge: true });
      const normalized = normalizeLessonRecord(id, sanitizedLesson);
      setLessons((prev) => [normalized, ...prev.filter((x) => x.id !== id)]);
      toast({
        title: `Lesson ${publishStatus === 'PUBLISHED' ? 'Published' : 'Saved as ' + publishStatus}`,
        description: `${cleanEp} — ${newLesson.title}`,
      });
      resetWizard();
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

  const handleManifestFileUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || '');
      setManifestText(txt);
      setValidationReport(null);
    };
    reader.readAsText(file);
  };

  const handleValidateManifest = () => {
    let parsed: any;
    try {
      parsed = JSON.parse(manifestText);
    } catch {
      setValidationReport({
        isValidForDraftImport: false,
        isReadyForPublication: false,
        blockingErrors: [{ code: 'INVALID_JSON', field: 'root', message: 'Invalid JSON syntax. Please check commas and brackets.' }],
        warnings: [],
        summary: {
          episodeId: '',
          languagesPresent: [],
          masterclassCount: 0,
          shortsCount: 0,
          thumbnailsCount: 0,
          pdfsCount: 0,
          subtitlesCount: 0,
          distinctQuestions: 0,
          topicMockTestCount: 0,
          additionalPracticeCount: 0,
          languageQuestionEntries: 0,
          placeholderCount: 0,
          ownerApprovalStatus: 'UNKNOWN',
        },
        normalized: null,
      });
      return;
    }

    const selectedTopic = CATALOG_SUBJECTS_AND_TOPICS.topics.find((t) => t.id === bulkTopicId);
    const report = validateEpisodeImport(
      parsed,
      lessons.map((l) => l.episodeId || ''),
      {
        courseIds: bulkCourseIds,
        subjectName: selectedTopic?.subject || parsed.subjectName || 'Post Office Guide Part I',
        topicId: bulkTopicId || parsed.topicId,
        topicName: selectedTopic?.name || parsed.topicName,
        updateKind: bulkUpdateKind,
      }
    );
    setValidationReport(report);
  };

  const handleConfirmBulkImport = async () => {
    if (!validationReport?.isValidForDraftImport || !validationReport.normalized) return;
    const imp = validationReport.normalized;
    setSaving(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore not initialized');

      const existing = lessons.find((l) => (l.episodeId || '').toUpperCase() === imp.episodeId) || null;
      const draftDoc = buildFirestoreDraftLesson(imp, existing);
      await setDoc(doc(db, 'lessons', draftDoc.id), draftDoc);

      // Idempotent Question Bank import (preserves stable QIDs, MODEL_QUESTION provenance, never duplicates)
      if (imp.questions.length > 0) {
        const mcqDocId = `mcq-${imp.episodeId.toLowerCase()}`;
        const formattedMcqs = imp.questions.map((q) => ({
          questionId: `${imp.episodeId}-${q.qid}`,
          qid: q.qid,
          section: q.section,
          difficulty: q.difficulty,
          topic: q.topic,
          classification: q.classification,
          verificationStatus: q.verificationStatus,
          question: q.q.en,
          localizedQuestion: q.q,
          options: q.opts,
          correctAnswer: q.ansText || q.ans,
          correctLetter: q.ans,
          explanation: q.exp.en,
          localizedExplanation: q.exp,
          elimination: q.elim || [],
          source: q.source,
        }));
        await setDoc(
          doc(db, 'syllabusMCQs', mcqDocId),
          JSON.parse(
            JSON.stringify({
              topicId: imp.topicId,
              topicName: imp.topicName,
              episodeId: imp.episodeId,
              fileName: `${imp.episodeId}_question_bank_v${imp.contentVersion}.json`,
              content: JSON.stringify(formattedMcqs),
              totalDistinctQuestions: imp.questions.length,
              status: 'DRAFT',
              contentVersion: imp.contentVersion,
              uploadedAt: new Date().toISOString(),
            })
          )
        );
      }

      setLessons((prev) => {
        const filtered = prev.filter((l) => l.id !== draftDoc.id);
        return [normalizeLessonRecord(draftDoc.id, draftDoc), ...filtered];
      });
      setValidationReport(null);
      toast({
        title: existing ? 'Episode Draft Updated (Idempotent)' : 'Episode Imported as DRAFT',
        description: `${imp.episodeId} (${imp.questions.length} questions, ${imp.pdfsCount} PDFs) saved as DRAFT. Publish only after explicit owner approval.`,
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
            Add video classes, import complete trilingual episodes, and manage publication states.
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
            Manage Existing Classes ({lessons.length + legacyVideos.length})
          </Button>
          <Button
            type="button"
            variant={activeTab === 'wizard' ? 'default' : 'outline'}
            onClick={() => {
              resetWizard();
              setActiveTab('wizard');
            }}
            className={cn('min-h-[42px]', activeTab === 'wizard' && 'bg-[#D62927] hover:bg-[#b8201e]')}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Video Class
          </Button>
          <Button
            type="button"
            variant={activeTab === 'bulk' ? 'default' : 'outline'}
            onClick={() => setActiveTab('bulk')}
            className={cn('min-h-[42px]', activeTab === 'bulk' && 'bg-[#0F172A]')}
          >
            <Upload className="h-4 w-4 mr-1.5" />
            Import Complete Episode
          </Button>
        </div>
      </div>

      {/* TAB 1: LESSONS LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          {loadError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={loadLessons}>
                Retry
              </Button>
            </div>
          )}

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search episode, title, subject..."
                className="pl-9 h-10 bg-white"
              />
            </div>
            <select
              aria-label="Filter by examination"
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
            >
              <option value="ALL">All Examinations</option>
              <option value="MTS">MTS</option>
              <option value="POSTMAN">Postman / MG</option>
              <option value="PA">PA / SA</option>
              <option value="IP">Inspector Posts</option>
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          {loadingLessons ? (
            <div className="p-8 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#D62927]" />
            </div>
          ) : filteredLessons.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
              <p className="font-semibold text-[#0F172A]">No matching structured video lessons</p>
              <p className="text-sm text-slate-600">
                Click &ldquo;Add Video Class&rdquo; or &ldquo;Import Complete Episode&rdquo; to create a trilingual lesson.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLessons.map((l) => {
                const safeVariants = l.variants && typeof l.variants === 'object' ? l.variants : {};
                const langList = Object.keys(safeVariants);
                const examList = Array.isArray(l.examCategories) ? l.examCategories : [];

                return (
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
                        {l.isIncomplete && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700">
                            Incomplete Metadata
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          {l.accessTier === 'free' ? 'Free' : 'Premium'} •{' '}
                          {langList.length > 0 ? langList.join(', ') : 'No languages attached'}
                        </span>
                      </div>
                      <p className="font-bold text-[#0F172A]">{l.title}</p>
                      <p className="text-xs text-slate-600">
                        {l.subjectName} • Exams: {examList.length > 0 ? examList.join(', ') : 'None assigned'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditLesson(l)}
                        className="min-h-[38px]"
                      >
                        <Edit3 className="h-3.5 w-3.5 mr-1" />
                        Edit
                      </Button>
                      {l.status !== 'PUBLISHED' ? (
                        <Button
                          size="sm"
                          disabled={l.isIncomplete}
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
                        aria-label="Archive lesson"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteLesson(l.id)}
                        className="min-h-[38px] text-red-600 hover:text-red-700"
                        aria-label="Delete lesson"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Preserved Legacy Free Demonstration Classes */}
          {legacyVideos.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wide">
                Preserved Free Demonstration Classes ({legacyVideos.length})
              </h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {legacyVideos.map((v) => (
                  <div key={v.id} className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-sm">
                    <p className="font-semibold text-[#0F172A]">{v.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Free Demonstration • Exams: {(v.examCategories || []).join(', ') || 'All'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 5-STEP ADD / EDIT LESSON WIZARD */}
      {activeTab === 'wizard' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-5">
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
                <label className="text-xs font-semibold text-slate-700">Episode Number / ID *</label>
                <Input
                  value={episodeId}
                  onChange={(e) => setEpisodeId(e.target.value)}
                  placeholder="e.g. B-MATH-EP003"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Lesson Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Profit & Loss Shortcuts for MTS"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Subject *</label>
                <select
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-slate-200 bg-white text-sm text-[#0F172A]"
                >
                  {CATALOG_SUBJECTS_AND_TOPICS.subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  {!CATALOG_SUBJECTS_AND_TOPICS.subjects.includes(subjectName) && (
                    <option value={subjectName}>{subjectName}</option>
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Syllabus Topic (Auto-maps ID)</label>
                <select
                  value={topicId}
                  onChange={(e) => {
                    const selected = CATALOG_SUBJECTS_AND_TOPICS.topics.find((t) => t.id === e.target.value);
                    setTopicId(e.target.value);
                    if (selected) {
                      setTopicName(selected.name);
                      setSubjectName(selected.subject);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-md border border-slate-200 bg-white text-sm text-[#0F172A]"
                >
                  <option value="">Select a syllabus topic...</option>
                  {CATALOG_SUBJECTS_AND_TOPICS.topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.subject} — {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Examinations</label>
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
                <label className="text-xs font-semibold text-slate-700">Lesson Description</label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short, clear exam-focused summary of this class..."
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                <p className="font-bold">Staging Mode — Simulated File Selection (Not Live Upload)</p>
                <p>
                  Selecting a local video file below generates a staging asset reference locally without uploading or transcoding video bytes. Live Cloudflare Stream upload &amp; HLS processing activates once streaming credentials are configured.
                </p>
              </div>
              {uploadNotice && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {uploadNotice}
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-3">
                {(
                  [
                    { code: 'EN' as const, label: 'English Video', val: enAssetId, set: setEnAssetId },
                    { code: 'TA' as const, label: 'Tamil Video (தமிழ்)', val: taAssetId, set: setTaAssetId },
                    { code: 'HI' as const, label: 'Hindi Video (हिन्दी)', val: hiAssetId, set: setHiAssetId },
                  ] as const
                ).map((item) => (
                  <div key={item.code} className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2">
                    <p className="text-sm font-bold text-[#0F172A]">{item.label}</p>
                    <label className="block">
                      <span className="sr-only">Select {item.label} file</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => handleSimulatedFileSelect(item.code, e.target.files?.[0]?.name)}
                        className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0F172A] file:text-white cursor-pointer"
                      />
                    </label>
                    <Input
                      value={item.val}
                      onChange={(e) => item.set(e.target.value)}
                      placeholder="or paste Stream ID"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Chapter Timestamps (one per line, e.g. 0:00 Introduction)
                </label>
                <Textarea value={chaptersText} onChange={(e) => setChaptersText(e.target.value)} rows={4} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Revision Notes / PDF ID</label>
                <Input
                  value={revisionPdfRef}
                  onChange={(e) => setRevisionPdfRef(e.target.value)}
                  placeholder="mat-bodmas-1"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Linked Topic Name (for MCQs)</label>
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
              <label className="text-xs font-semibold text-slate-700">Student Access Tier</label>
              <div className="flex gap-3">
                {(['free', 'premium'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setAccessTier(tier)}
                    className={cn(
                      'flex-1 min-h-[56px] px-4 rounded-xl border text-left',
                      accessTier === tier
                        ? 'border-[#D62927] bg-[#FCE8E9]/50'
                        : 'border-slate-200 bg-white'
                    )}
                  >
                    <p className="text-sm font-bold text-[#0F172A] capitalize">{tier} Class</p>
                    <p className="text-xs text-slate-600">
                      {tier === 'free'
                        ? 'Open to all registered students'
                        : 'Protected signed playback for eligible subscribers'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#0F172A]">Pre-Publication Checklist</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewMode(!previewMode)}
                  >
                    <Eye className="h-4 w-4 mr-1.5" />
                    {previewMode ? 'Hide Preview' : 'Preview as Student'}
                  </Button>
                </div>
                <p><strong>Episode:</strong> {episodeId || '(Missing)'} — {title || '(Missing)'}</p>
                <p><strong>Exams:</strong> {examCategories.join(', ')} | <strong>Access:</strong> {accessTier.toUpperCase()}</p>
                <p>
                  <strong>Languages Attached:</strong>{' '}
                  {[enAssetId && 'English', taAssetId && 'Tamil', hiAssetId && 'Hindi'].filter(Boolean).join(', ') || 'None (Required)'}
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
                <label className="text-xs font-semibold text-slate-700">Schedule Publication (Optional)</label>
                <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => handleSaveLesson('DRAFT')} className="min-h-[44px]">
                  Save Draft
                </Button>
                {scheduledAt && (
                  <Button type="button" variant="outline" disabled={saving} onClick={() => handleSaveLesson('SCHEDULED')} className="min-h-[44px]">
                    <Clock className="h-4 w-4 mr-1.5" />
                    Schedule
                  </Button>
                )}
                <Button type="button" disabled={saving} onClick={() => handleSaveLesson('PUBLISHED')} className="min-h-[44px] bg-[#15803D] hover:bg-[#15803D]/90 text-white">
                  <Send className="h-4 w-4 mr-1.5" />
                  Publish Lesson
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))} className="min-h-[42px]">
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            {step < WIZARD_STEPS.length - 1 && (
              <Button type="button" onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))} className="min-h-[42px] bg-[#0F172A]">
                Next Step
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SIMPLIFIED BRAG STUDIO & VERSIONED BULK EPISODE IMPORT */}
      {activeTab === 'bulk' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                <FileJson className="h-5 w-5 text-[#D62927]" />
                Import Complete Episode (BRAG Studio / Schema v2.0)
              </h3>
              <p className="text-xs text-slate-600">
                Upload <code>A_EP001_WEBSITE_MODULE.json</code> or a versioned manifest. Imports idempotently as <strong>DRAFT</strong> — never auto-publishes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Select Manifest JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => handleManifestFileUpload(e.target.files?.[0])}
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setManifestText(JSON.stringify(SAMPLE_MANIFEST, null, 2));
                  setValidationReport(null);
                }}
              >
                Load A-EP001 Pilot Template
              </Button>
            </div>
          </div>

          {/* Human-Readable Course, Topic & Update Kind Selectors (No Manual Firestore IDs) */}
          <div className="grid sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Applicable Courses</label>
              <div className="flex flex-wrap gap-1.5">
                {(['MTS', 'POSTMAN', 'PA', 'IP'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setBulkCourseIds((prev) =>
                        prev.includes(cat) ? (prev.length > 1 ? prev.filter((x) => x !== cat) : prev) : [...prev, cat]
                      )
                    }
                    className={cn(
                      'px-2.5 py-1 rounded text-xs font-semibold border',
                      bulkCourseIds.includes(cat)
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-slate-700 border-slate-200'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Syllabus Topic (Human-Readable)</label>
              <select
                value={bulkTopicId}
                onChange={(e) => {
                  setBulkTopicId(e.target.value);
                  setValidationReport(null);
                }}
                className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-[#0F172A]"
              >
                {CATALOG_SUBJECTS_AND_TOPICS.topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.subject} — {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Content Update Type</label>
              <select
                value={bulkUpdateKind}
                onChange={(e) => setBulkUpdateKind(e.target.value as EpisodeUpdateKind)}
                className="w-full h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-[#0F172A]"
              >
                <option value="initial_import">Initial Content Import</option>
                <option value="draft_update">Draft Update</option>
                <option value="academic_correction">Academic Correction</option>
                <option value="video_replacement">Replacement Video</option>
                <option value="material_revision">Revised Study Material</option>
                <option value="question_bank_update">Updated Question Bank</option>
              </select>
            </div>
          </div>

          <Textarea
            value={manifestText}
            onChange={(e) => {
              setManifestText(e.target.value);
              setValidationReport(null);
            }}
            rows={10}
            className="font-mono text-xs"
          />

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleValidateManifest} className="min-h-[44px]">
              Validate &amp; Preview Episode
            </Button>
            {validationReport?.isValidForDraftImport && (
              <Button
                type="button"
                disabled={saving}
                onClick={handleConfirmBulkImport}
                className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] text-white"
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                Confirm Import as DRAFT
              </Button>
            )}
          </div>

          {validationReport && (
            <div className="space-y-3">
              {/* Episode Asset & Academic Summary Preview */}
              {validationReport.normalized && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm text-[#0F172A]">
                      {validationReport.summary.episodeId} — {validationReport.normalized.titles.en}
                    </p>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                      Import Status: DRAFT ({validationReport.summary.ownerApprovalStatus})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="p-2 rounded bg-white border border-slate-200">
                      <p className="text-slate-500">Languages</p>
                      <p className="font-bold text-[#0F172A]">{validationReport.summary.languagesPresent.join(', ') || 'None'}</p>
                    </div>
                    <div className="p-2 rounded bg-white border border-slate-200">
                      <p className="text-slate-500">Videos / Shorts / Thumbs</p>
                      <p className="font-bold text-[#0F172A]">
                        {validationReport.summary.masterclassCount} MC • {validationReport.summary.shortsCount} Shorts • {validationReport.summary.thumbnailsCount} Thumbs
                      </p>
                    </div>
                    <div className="p-2 rounded bg-white border border-slate-200">
                      <p className="text-slate-500">PDFs / Subtitles</p>
                      <p className="font-bold text-[#0F172A]">
                        {validationReport.summary.pdfsCount} PDFs • {validationReport.summary.subtitlesCount} Subtitles
                      </p>
                    </div>
                    <div className="p-2 rounded bg-white border border-slate-200">
                      <p className="text-slate-500">Question Bank</p>
                      <p className="font-bold text-[#0F172A]">
                        {validationReport.summary.distinctQuestions} Qs ({validationReport.summary.topicMockTestCount} Mock / {validationReport.summary.additionalPracticeCount} Practice)
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Blocking Errors */}
              {validationReport.blockingErrors.length > 0 && (
                <div className="p-4 rounded-xl border bg-red-50 border-red-200 text-red-800 text-xs space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" />
                    Blocking Validation Errors ({validationReport.blockingErrors.length}) — Import Blocked:
                  </p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {validationReport.blockingErrors.map((err, i) => (
                      <li key={i}><strong>[{err.code}]</strong> {err.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Non-Blocking Warnings */}
              {validationReport.warnings.length > 0 && (
                <div className="p-4 rounded-xl border bg-amber-50 border-amber-200 text-amber-900 text-xs space-y-1">
                  <p className="font-bold">Academic &amp; Package Warnings ({validationReport.warnings.length}) — Allowed for DRAFT Only:</p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {validationReport.warnings.map((w, i) => (
                      <li key={i}><strong>[{w.code}]</strong> {w.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {validationReport.isValidForDraftImport && (
                <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-[#15803D] text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Validation passed for DRAFT import. Click &quot;Confirm Import as DRAFT&quot; to write safely without auto-publishing.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
