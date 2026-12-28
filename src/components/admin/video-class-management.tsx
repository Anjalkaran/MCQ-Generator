"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  RefreshCw,
  Image as ImageIcon,
  Subtitles,
  X,
  FolderOpen,
} from 'lucide-react';
import { R2StorageStatusCard } from '@/components/admin/r2-storage-status-card';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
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

type ExamCode = 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B';
type LangCode = 'EN' | 'TA' | 'HI';

interface CatalogTopic {
  id: string;
  name: string;
  subject: string;
  part: 'Part A' | 'Part B';
  exams: ExamCode[];
  subTopics: string[];
}

const CATALOG_DATA = (() => {
  const subjects = new Map<string, { name: string; part: 'Part A' | 'Part B' }>();
  const topics: CatalogTopic[] = [];
  const topicMap = new Map<string, CatalogTopic>();

  const bps: { code: ExamCode; bp: any }[] = [
    { code: 'MTS', bp: MTS_BLUEPRINT },
    { code: 'POSTMAN', bp: POSTMAN_BLUEPRINT },
    { code: 'PA', bp: PA_BLUEPRINT },
  ];

  for (const { code, bp } of bps) {
    for (const part of bp.parts || []) {
      const partLabel: 'Part A' | 'Part B' = String(part.partName || '').toLowerCase().includes('b')
        ? 'Part B'
        : 'Part A';
      for (const sec of part.sections || []) {
        if (!subjects.has(sec.sectionName)) {
          subjects.set(sec.sectionName, { name: sec.sectionName, part: partLabel });
        }
        for (const t of sec.topics || []) {
          const existing = topicMap.get(t.id);
          const subs = Array.isArray(t.subTopics) ? t.subTopics.map(String) : [];
          if (existing) {
            if (!existing.exams.includes(code)) existing.exams.push(code);
            for (const st of subs) {
              if (!existing.subTopics.includes(st)) existing.subTopics.push(st);
            }
          } else {
            const item: CatalogTopic = {
              id: t.id,
              name: t.name,
              subject: sec.sectionName,
              part: partLabel,
              exams: [code],
              subTopics: subs,
            };
            topicMap.set(t.id, item);
            topics.push(item);
          }
        }
      }
    }
  }
  return {
    subjects: Array.from(subjects.values()),
    topics,
  };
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
};

const WIZARD_STEPS = [
  '1. Class Details',
  '2. Videos & Subtitles',
  '3. Chapters & Access',
  '4. Preview & Publish',
];

interface VariantUploadState {
  objectKey: string;
  subtitleKey: string;
  subtitleFileName: string;
  fileName: string;
  fileSizeBytes: number;
  uploadedBytes: number;
  uploadedAt: string;
  durationSeconds: number;
  progressPct: number;
  status: 'idle' | 'uploading' | 'verifying' | 'verified' | 'cancelled' | 'error';
  variantStatus: VideoProcessingState;
  errorMsg: string | null;
  previewUrl: string | null;
  lastFile: File | null;
  titleOverride: string;
  descriptionOverride: string;
  chaptersText: string;
}

const emptyVariantState = (): VariantUploadState => ({
  objectKey: '',
  subtitleKey: '',
  subtitleFileName: '',
  fileName: '',
  fileSizeBytes: 0,
  uploadedBytes: 0,
  uploadedAt: '',
  durationSeconds: 0,
  progressPct: 0,
  status: 'idle',
  variantStatus: 'PUBLISHED',
  errorMsg: null,
  previewUrl: null,
  lastFile: null,
  titleOverride: '',
  descriptionOverride: '',
  chaptersText: '0:00 Introduction\n2:00 Core Concepts\n8:00 Exam Questions',
});

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function srtToVtt(raw: string): string {
  if (raw.trim().startsWith('WEBVTT')) return raw;
  return 'WEBVTT\n\n' + raw.replace(/\r\n/g, '\n').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').trim() + '\n';
}

function probeLocalVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        const d = Number.isFinite(vid.duration) ? Math.round(vid.duration) : 0;
        URL.revokeObjectURL(url);
        resolve(d);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      vid.src = url;
    } catch {
      resolve(0);
    }
  });
}

function uploadBlobWithProgress(
  uploadURL: string,
  blob: Blob,
  contentType: string,
  onProgress: (pct: number, loadedBytes: number) => void,
  onRegisterXhr?: (xhr: XMLHttpRequest) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    if (onRegisterXhr) onRegisterXhr(xhr);
    xhr.open('PUT', uploadURL, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)), e.loaded);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100, blob.size);
        resolve();
      } else {
        reject(new Error(`Cloudflare R2 upload failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onabort = () => reject(new Error('UPLOAD_CANCELLED'));
    xhr.onerror = () => reject(new Error('Network/CORS error during R2 upload. Check connection and retry.'));
    xhr.send(blob);
  });
}

/**
 * Defensive normalizer to guarantee incomplete or partially migrated Firestore
 * lesson records NEVER crash the Admin Video Library.
 */
export function normalizeLessonRecord(id: string, raw: any): AcademyLesson & { isIncomplete: boolean; part?: string } {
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
    subtopicName: typeof safeObj.subtopicName === 'string' ? safeObj.subtopicName : undefined,
    topicIds: Array.isArray(safeObj.topicIds) ? safeObj.topicIds : undefined,
    topicMappings: Array.isArray(safeObj.topicMappings) ? safeObj.topicMappings : undefined,
    displayOrder: typeof safeObj.displayOrder === 'number' ? safeObj.displayOrder : undefined,
    part: typeof safeObj.part === 'string' ? (safeObj.part as 'Part A' | 'Part B') : 'Part A',
    accessTier: safeObj.accessTier === 'free' ? 'free' : 'premium',
    permittedPlans: Array.isArray(safeObj.permittedPlans) ? safeObj.permittedPlans : [],
    thumbnailUrl: typeof safeObj.thumbnailUrl === 'string' ? safeObj.thumbnailUrl : undefined,
    thumbnailObjectKey: typeof safeObj.thumbnailObjectKey === 'string' ? safeObj.thumbnailObjectKey : undefined,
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

export function VideoClassManagement({
  initialVideos,
  initialTab = 'library',
}: {
  initialVideos: VideoClass[];
  initialTab?: 'library' | 'wizard' | 'bulk';
}) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'library' | 'wizard' | 'bulk'>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [lessons, setLessons] = useState<(AcademyLesson & { isIncomplete?: boolean; part?: string })[]>([]);
  const [legacyVideos] = useState<VideoClass[]>(Array.isArray(initialVideos) ? initialVideos : []);
  const [loadingLessons, setLoadingLessons] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Library search & comprehensive filters
  const [searchQuery, setSearchQuery] = useState('');
  const [examFilter, setExamFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [langFilter, setLangFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Preview & Delete confirmation modal state
  const [previewLesson, setPreviewLesson] = useState<AcademyLesson | null>(null);
  const [previewLang, setPreviewLang] = useState<ContentLanguage>('English');
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirmDeleteLesson, setConfirmDeleteLesson] = useState<AcademyLesson | null>(null);

  // Wizard State
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [episodeId, setEpisodeId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [part, setPart] = useState<'Part A' | 'Part B'>('Part A');
  const [subjectName, setSubjectName] = useState('Post Office Guide Part I');
  const [chapterName, setChapterName] = useState('');
  const [topicId, setTopicId] = useState('MTS-PA-S1-T1');
  const [topicName, setTopicName] = useState('Organization of the Department');
  const [subtopicName, setSubtopicName] = useState('');
  const [additionalTopicIds, setAdditionalTopicIds] = useState<string[]>([]);
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [examCategories, setExamCategories] = useState<ExamCode[]>(['MTS', 'POSTMAN', 'PA']);
  const [accessTier, setAccessTier] = useState<VideoAccessTier>('premium');
  const [officialReference, setOfficialReference] = useState('');
  const [thumbnailKey, setThumbnailKey] = useState('');
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const [thumbnailProgress, setThumbnailProgress] = useState<number>(0);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [wizardPreviewLang, setWizardPreviewLang] = useState<LangCode>('EN');

  const [variantState, setVariantState] = useState<Record<LangCode, VariantUploadState>>({
    EN: emptyVariantState(),
    TA: emptyVariantState(),
    HI: emptyVariantState(),
  });
  const [activeChapterLang, setActiveChapterLang] = useState<LangCode>('EN');
  const xhrRefs = useRef<Record<LangCode, XMLHttpRequest | null>>({ EN: null, TA: null, HI: null });

  // Bulk Manifest Import State (preserved BRAG Studio workflow)
  const [manifestText, setManifestText] = useState(JSON.stringify(SAMPLE_MANIFEST, null, 2));
  const [bulkTopicId, setBulkTopicId] = useState('MTS-PA-S1-T1');
  const [bulkCourseIds, setBulkCourseIds] = useState<ExamCode[]>(['MTS', 'POSTMAN', 'PA']);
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

  const subjectsForPart = useMemo(() => {
    const filtered = CATALOG_DATA.subjects.filter((s) => s.part === part);
    return filtered.length > 0 ? filtered : CATALOG_DATA.subjects;
  }, [part]);

  const topicsForSubject = useMemo(() => {
    const filtered = CATALOG_DATA.topics.filter((t) => t.subject === subjectName);
    return filtered.length > 0 ? filtered : CATALOG_DATA.topics;
  }, [subjectName]);

  const selectedPrimaryTopic = useMemo(
    () => CATALOG_DATA.topics.find((t) => t.id === topicId) || null,
    [topicId]
  );

  const filteredLessons = useMemo(() => {
    return lessons
      .filter((l) => {
        if (examFilter !== 'ALL' && !(l.examCategories || []).includes(examFilter as any)) return false;
        if (subjectFilter !== 'ALL' && l.subjectName !== subjectFilter) return false;
        if (tierFilter !== 'ALL' && l.accessTier !== tierFilter) return false;
        if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
        if (langFilter !== 'ALL') {
          const vKeys = Object.keys(l.variants || {});
          if (!vKeys.includes(langFilter)) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            (l.title || '').toLowerCase().includes(q) ||
            (l.episodeId || '').toLowerCase().includes(q) ||
            (l.subjectName || '').toLowerCase().includes(q) ||
            (l.topicName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  }, [lessons, examFilter, subjectFilter, langFilter, tierFilter, statusFilter, searchQuery]);

  const getIdToken = async () => {
    const auth = getFirebaseAuth();
    const token = await auth?.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator sign-in session expired. Please refresh and sign in again.');
    return token;
  };

  const invalidateAvailabilityCache = async () => {
    try {
      const idToken = await getIdToken();
      await fetch('/api/syllabus/availability', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
    } catch {
      // Non-blocking cache invalidation
    }
  };

  const cleanupUnsharedR2Object = async (objectKey: string, ignoreLessonId?: string) => {
    if (!objectKey || objectKey.startsWith('staging-')) return;
    try {
      const idToken = await getIdToken();
      await fetch('/api/video/verify-object', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ objectKey, ignoreLessonId }),
      });
    } catch {
      // Non-blocking cleanup
    }
  };

  const ensureEpisodeId = () => {
    const clean = episodeId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-');
    if (clean) return clean;
    const autoId = `CLS-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    setEpisodeId(autoId);
    return autoId;
  };

  const handleCancelUpload = (lang: LangCode) => {
    const xhr = xhrRefs.current[lang];
    if (xhr) {
      xhr.abort();
      xhrRefs.current[lang] = null;
    }
    setVariantState((prev) => ({
      ...prev,
      [lang]: {
        ...prev[lang],
        status: 'cancelled',
        progressPct: 0,
        uploadedBytes: 0,
        errorMsg: 'Upload cancelled by administrator.',
      },
    }));
    toast({ title: 'Upload Cancelled', description: 'You can retry or choose another MP4 file.' });
  };

  const handleRealVideoUpload = async (lang: LangCode, file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.mp4') && file.type !== 'video/mp4') {
      toast({ title: 'MP4 Video Required', description: 'Please select an H.264 MP4 video file.', variant: 'destructive' });
      return;
    }

    // Duplicate file guard within current lesson variants
    const duplicateInWizard = (Object.entries(variantState) as [LangCode, VariantUploadState][]).find(
      ([k, v]) => k !== lang && v.status === 'verified' && v.fileName === file.name && v.fileSizeBytes === file.size
    );
    if (duplicateInWizard) {
      toast({
        title: 'Duplicate File Detected',
        description: `${file.name} is already uploaded for ${duplicateInWizard[0]}. Select the language-specific MP4.`,
        variant: 'destructive',
      });
      return;
    }

    const epId = ensureEpisodeId();
    const langName = lang === 'EN' ? 'English' : lang === 'TA' ? 'Tamil' : 'Hindi';
    const previousKey = variantState[lang].objectKey;

    setVariantState((prev) => ({
      ...prev,
      [lang]: {
        ...prev[lang],
        fileName: file.name,
        fileSizeBytes: file.size,
        uploadedBytes: 0,
        progressPct: 1,
        status: 'uploading',
        errorMsg: null,
        lastFile: file,
      },
    }));

    try {
      const durationSec = await probeLocalVideoDuration(file);
      const idToken = await getIdToken();

      // 1. Request authorized presigned PUT URL from server
      const urlRes = await fetch('/api/video/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ episodeId: epId, language: langName, fileName: file.name, assetType: 'video' }),
      });
      const urlData = await urlRes.json();
      if (!urlRes.ok || !urlData.uploadURL || urlData.simulatedStaging) {
        throw new Error(urlData.error || urlData.message || 'Cloudflare R2 upload URL could not be issued.');
      }

      // 2. Direct browser -> private Cloudflare R2 PUT with real XHR progress & cancel support
      await uploadBlobWithProgress(
        urlData.uploadURL,
        file,
        'video/mp4',
        (pct, loadedBytes) => {
          setVariantState((prev) => ({
            ...prev,
            [lang]: { ...prev[lang], progressPct: pct, uploadedBytes: loadedBytes },
          }));
        },
        (xhr) => {
          xhrRefs.current[lang] = xhr;
        }
      );
      xhrRefs.current[lang] = null;

      // 3. Server-side HEAD verification (existence, size > 0, permitted MIME) + Admin preview URL
      setVariantState((prev) => ({ ...prev, [lang]: { ...prev[lang], status: 'verifying', progressPct: 100 } }));
      const verifyRes = await fetch('/api/video/verify-object', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ objectKey: urlData.assetUid, assetType: 'video' }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        await cleanupUnsharedR2Object(urlData.assetUid, editingLessonId || undefined);
        throw new Error(verifyData.error || 'Uploaded video could not be verified on Cloudflare R2.');
      }

      if (previousKey && previousKey !== urlData.assetUid) {
        await cleanupUnsharedR2Object(previousKey, editingLessonId || undefined);
      }

      setVariantState((prev) => ({
        ...prev,
        [lang]: {
          ...prev[lang],
          objectKey: urlData.assetUid,
          fileSizeBytes: verifyData.sizeBytes || file.size,
          uploadedBytes: verifyData.sizeBytes || file.size,
          uploadedAt: new Date().toISOString(),
          durationSeconds: durationSec || prev[lang].durationSeconds || 60,
          status: 'verified',
          progressPct: 100,
          errorMsg: null,
          previewUrl: verifyData.previewUrl || null,
        },
      }));
      setWizardPreviewLang(lang);

      toast({
        title: `${langName} Video Uploaded & Verified`,
        description: `${file.name} (${formatBytes(verifyData.sizeBytes || file.size)}) stored in private Cloudflare R2.`,
      });
    } catch (e: any) {
      xhrRefs.current[lang] = null;
      if (e?.message === 'UPLOAD_CANCELLED') return;
      setVariantState((prev) => ({
        ...prev,
        [lang]: {
          ...prev[lang],
          status: 'error',
          errorMsg: e?.message || 'Upload failed.',
        },
      }));
      toast({ title: `${langName} Upload Failed`, description: e?.message || 'Please retry.', variant: 'destructive' });
    }
  };

  const handleSubtitleUpload = async (lang: LangCode, file?: File | null) => {
    if (!file) return;
    const epId = ensureEpisodeId();
    const langName = lang === 'EN' ? 'English' : lang === 'TA' ? 'Tamil' : 'Hindi';
    try {
      const rawText = await file.text();
      const vttText = srtToVtt(rawText);
      const vttName = file.name.replace(/\.srt$/i, '.vtt');
      const idToken = await getIdToken();
      const urlRes = await fetch('/api/video/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ episodeId: epId, language: langName, fileName: vttName, assetType: 'subtitle' }),
      });
      const urlData = await urlRes.json();
      if (!urlRes.ok || !urlData.uploadURL) throw new Error(urlData.error || 'Subtitle upload URL error.');

      await uploadBlobWithProgress(urlData.uploadURL, new Blob([vttText], { type: 'text/vtt' }), 'text/vtt', () => {});
      const verifyRes = await fetch('/api/video/verify-object', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ objectKey: urlData.assetUid, assetType: 'subtitle' }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(verifyData.error || 'Subtitle verification failed.');
      }
      setVariantState((prev) => ({
        ...prev,
        [lang]: { ...prev[lang], subtitleKey: urlData.assetUid, subtitleFileName: vttName },
      }));
      toast({ title: `${langName} Subtitles Uploaded`, description: vttName });
    } catch (e: any) {
      toast({ title: 'Subtitle upload failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleThumbnailUpload = async (file?: File | null) => {
    if (!file) return;
    const epId = ensureEpisodeId();
    setUploadingThumb(true);
    setThumbnailProgress(5);
    try {
      const idToken = await getIdToken();
      const urlRes = await fetch('/api/video/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ episodeId: epId, language: 'shared', fileName: file.name, assetType: 'thumbnail' }),
      });
      const urlData = await urlRes.json();
      if (!urlRes.ok || !urlData.uploadURL) throw new Error(urlData.error || 'Thumbnail upload URL error.');

      await uploadBlobWithProgress(urlData.uploadURL, file, file.type || 'image/jpeg', (pct) => setThumbnailProgress(pct));
      const verifyRes = await fetch('/api/video/verify-object', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ objectKey: urlData.assetUid, assetType: 'thumbnail' }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(verifyData.error || 'Thumbnail verification failed.');
      }
      setThumbnailKey(urlData.assetUid);
      setThumbnailPreviewUrl(verifyData.previewUrl || URL.createObjectURL(file));
      toast({ title: 'Thumbnail Uploaded', description: `${file.name} verified in private R2.` });
    } catch (e: any) {
      toast({ title: 'Thumbnail upload failed', description: e?.message, variant: 'destructive' });
    } finally {
      setUploadingThumb(false);
    }
  };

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
        return { id: `ch-${idx + 1}`, seconds: idx * 120, label: line };
      });
  };

  const formatChaptersToText = (chapters?: { seconds: number; label: string }[]) => {
    if (!Array.isArray(chapters) || chapters.length === 0) {
      return '0:00 Introduction\n2:00 Core Concepts';
    }
    return chapters
      .map((c) => {
        const m = Math.floor((c.seconds || 0) / 60);
        const s = String((c.seconds || 0) % 60).padStart(2, '0');
        return `${m}:${s} ${c.label}`;
      })
      .join('\n');
  };

  const resetWizard = () => {
    setEditingLessonId(null);
    setEpisodeId('');
    setTitle('');
    setDescription('');
    setPart('Part A');
    setSubjectName('Post Office Guide Part I');
    setChapterName('');
    setTopicId('MTS-PA-S1-T1');
    setTopicName('Organization of the Department');
    setSubtopicName('');
    setAdditionalTopicIds([]);
    setDisplayOrder(lessons.length + 1);
    setExamCategories(['MTS', 'POSTMAN', 'PA']);
    setAccessTier('premium');
    setOfficialReference('');
    setThumbnailKey('');
    setThumbnailPreviewUrl(null);
    setThumbnailProgress(0);
    setVariantState({ EN: emptyVariantState(), TA: emptyVariantState(), HI: emptyVariantState() });
    setStep(0);
  };

  const startEditLesson = (l: AcademyLesson & { part?: string }, initialStep = 0) => {
    const sv = l.variants && typeof l.variants === 'object' ? l.variants : {};
    setEditingLessonId(l.id);
    setEpisodeId(l.episodeId || '');
    setTitle(l.title || '');
    setDescription(l.description || '');
    setPart(l.part === 'Part B' ? 'Part B' : 'Part A');
    setSubjectName(l.subjectName || 'Post Office Guide Part I');
    setChapterName(l.chapterName || '');
    setTopicId(l.topicId || 'MTS-PA-S1-T1');
    setTopicName(l.topicName || '');
    setSubtopicName(l.subtopicName || '');
    setAdditionalTopicIds(Array.isArray(l.topicIds) ? l.topicIds.filter((tid) => tid !== l.topicId) : []);
    setDisplayOrder(typeof l.displayOrder === 'number' ? l.displayOrder : 1);
    setExamCategories(Array.isArray(l.examCategories) && l.examCategories.length ? (l.examCategories as ExamCode[]) : ['MTS']);
    setAccessTier(l.accessTier === 'free' ? 'free' : 'premium');
    setOfficialReference(l.officialReference || '');
    setThumbnailKey((l as any).thumbnailObjectKey || '');
    setThumbnailPreviewUrl(l.thumbnailUrl || null);

    const mapVariant = (v: any): VariantUploadState => {
      if (!v || !v.providerAssetId) return emptyVariantState();
      return {
        ...emptyVariantState(),
        objectKey: v.providerAssetId,
        subtitleKey: v.subtitleAssetId || '',
        subtitleFileName: v.subtitleAssetId ? String(v.subtitleAssetId).split('/').pop() || '' : '',
        fileName: String(v.providerAssetId).split('/').pop() || v.providerAssetId,
        fileSizeBytes: Number(v.fileSizeBytes || 0),
        uploadedBytes: Number(v.fileSizeBytes || 0),
        uploadedAt: v.uploadedAt || '',
        durationSeconds: Number(v.durationSeconds || 0),
        status: 'verified',
        variantStatus: (v.status as VideoProcessingState) || l.status || 'DRAFT',
        progressPct: 100,
        titleOverride: v.title || '',
        descriptionOverride: v.description || '',
        chaptersText: formatChaptersToText(v.chapters),
      };
    };

    setVariantState({
      EN: mapVariant(sv.English),
      TA: mapVariant(sv.Tamil),
      HI: mapVariant(sv.Hindi),
    });
    setStep(initialStep);
    setActiveTab('wizard');
  };

  const handleSaveLesson = async (publishStatus: VideoProcessingState) => {
    if (!title.trim()) {
      toast({ title: 'Class Title Required', description: 'Please enter a clear, student-friendly class title.', variant: 'destructive' });
      setStep(0);
      return;
    }
    if (examCategories.length === 0) {
      toast({ title: 'Select Examination', description: 'Choose at least one applicable exam (MTS, Postman, or PA/SA).', variant: 'destructive' });
      setStep(0);
      return;
    }

    const cleanEp = ensureEpisodeId();
    if (!editingLessonId && lessons.some((l) => (l.episodeId || '').toUpperCase() === cleanEp)) {
      toast({ title: 'Duplicate Episode Code', description: `${cleanEp} already exists. Edit the existing lesson or change the code.`, variant: 'destructive' });
      return;
    }

    const variants: Record<string, any> = {};
    const langs: { code: LangCode; name: ContentLanguage }[] = [
      { code: 'EN', name: 'English' },
      { code: 'TA', name: 'Tamil' },
      { code: 'HI', name: 'Hindi' },
    ];
    for (const { code, name } of langs) {
      const st = variantState[code];
      if (st.objectKey.trim()) {
        const effectiveVariantStatus: VideoProcessingState =
          publishStatus === 'DRAFT'
            ? 'DRAFT'
            : publishStatus === 'ARCHIVED'
            ? 'ARCHIVED'
            : st.variantStatus || 'PUBLISHED';
        variants[name] = {
          language: name,
          provider: 'cloudflare_r2' as VideoProviderType,
          providerAssetId: st.objectKey.trim(),
          subtitleAssetId: st.subtitleKey.trim() || undefined,
          durationSeconds: st.durationSeconds || 60,
          fileSizeBytes: st.fileSizeBytes || undefined,
          uploadedAt: st.uploadedAt || new Date().toISOString(),
          title: st.titleOverride.trim() || undefined,
          description: st.descriptionOverride.trim() || undefined,
          chapters: parseChapters(st.chaptersText),
          status: effectiveVariantStatus,
        };
      }
    }

    if (publishStatus === 'PUBLISHED' && Object.keys(variants).length === 0) {
      toast({
        title: 'Upload at least one language video before publishing',
        description: 'You can save as Draft now, or upload an English, Tamil, or Hindi MP4 first.',
        variant: 'destructive',
      });
      setStep(1);
      return;
    }

    if (
      publishStatus === 'PUBLISHED' &&
      !Object.values(variants).some((v: any) => v.status === 'PUBLISHED')
    ) {
      toast({
        title: 'Publish at least one language version',
        description: 'Set at least one uploaded language variant to Published before publishing the lesson.',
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
      const existing = lessons.find((x) => x.id === id);
      const mappedTopicIds = Array.from(new Set([topicId.trim(), ...additionalTopicIds].filter(Boolean)));
      const mappedTopics = mappedTopicIds
        .map((tid) => CATALOG_DATA.topics.find((t) => t.id === tid))
        .filter((t): t is CatalogTopic => Boolean(t))
        .map((t) => ({ topicId: t.id, topicName: t.name, subjectName: t.subject }));

      const payload: Record<string, any> = {
        id,
        episodeId: cleanEp,
        title: title.trim(),
        titleTa: variantState.TA.titleOverride.trim() || undefined,
        titleHi: variantState.HI.titleOverride.trim() || undefined,
        description: description.trim(),
        examCategories,
        part,
        subjectName: subjectName.trim() || 'General',
        chapterName: chapterName.trim() || undefined,
        topicId: topicId.trim() || undefined,
        topicName: topicName.trim() || undefined,
        subtopicName: subtopicName.trim() || undefined,
        topicIds: mappedTopicIds,
        topicMappings: mappedTopics,
        displayOrder: Number.isFinite(displayOrder) && displayOrder > 0 ? Math.round(displayOrder) : 1,
        accessTier,
        thumbnailObjectKey: thumbnailKey.trim() || undefined,
        officialReference: officialReference.trim() || undefined,
        status: publishStatus,
        variants,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const sanitized = JSON.parse(JSON.stringify(payload));
      await setDoc(doc(db, 'lessons', id), sanitized, { merge: true });
      const normalized = normalizeLessonRecord(id, sanitized);
      setLessons((prev) => [normalized, ...prev.filter((x) => x.id !== id)]);
      await invalidateAvailabilityCache();
      toast({
        title: publishStatus === 'PUBLISHED' ? 'Video Class Published' : `Saved as ${publishStatus}`,
        description: `${normalized.title} (${Object.keys(variants).join(', ') || 'Draft metadata'})`,
      });
      resetWizard();
      setActiveTab('library');
    } catch (e: any) {
      toast({ title: 'Save Failed', description: e?.message || 'Check admin permissions and try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (lessonId: string, nextStatus: VideoProcessingState) => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await updateDoc(doc(db, 'lessons', lessonId), { status: nextStatus, updatedAt: new Date().toISOString() });
      setLessons((prev) => prev.map((l) => (l.id === lessonId ? { ...l, status: nextStatus } : l)));
      await invalidateAvailabilityCache();
      toast({ title: `Lesson status updated to ${nextStatus}` });
    } catch (e: any) {
      toast({ title: 'Update failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleDeleteLesson = async (lesson: AcademyLesson) => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await deleteDoc(doc(db, 'lessons', lesson.id));

      // Safely clean up unshared R2 assets (skips any object referenced by another lesson)
      const keysToCheck = new Set<string>();
      if (lesson.thumbnailObjectKey) keysToCheck.add(lesson.thumbnailObjectKey);
      for (const v of Object.values(lesson.variants || {}) as any[]) {
        if (v?.providerAssetId) keysToCheck.add(v.providerAssetId);
        if (v?.subtitleAssetId) keysToCheck.add(v.subtitleAssetId);
      }
      for (const key of keysToCheck) {
        await cleanupUnsharedR2Object(key, lesson.id);
      }

      setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
      setConfirmDeleteLesson(null);
      await invalidateAvailabilityCache();
      toast({ title: 'Video lesson deleted' });
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e?.message, variant: 'destructive' });
    }
  };

  const openLibraryPreview = async (lesson: AcademyLesson) => {
    setPreviewLesson(lesson);
    const langs = Object.keys(lesson.variants || {}) as ContentLanguage[];
    const initialLang = langs[0] || 'English';
    setPreviewLang(initialLang);
    await loadAdminPreviewStream(lesson, initialLang);
  };

  const loadAdminPreviewStream = async (lesson: AcademyLesson, lang: ContentLanguage) => {
    setPreviewLang(lang);
    setPreviewSignedUrl(null);
    const variant = (lesson.variants as any)?.[lang];
    if (!variant?.providerAssetId) return;
    setLoadingPreview(true);
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/video/verify-object', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ objectKey: variant.providerAssetId }),
      });
      const data = await res.json();
      if (res.ok && data.previewUrl) {
        setPreviewSignedUrl(data.previewUrl);
      } else {
        toast({ title: 'Preview unavailable', description: data.error || 'Video object not found in R2.', variant: 'destructive' });
      }
    } catch (e: any) {
      toast({ title: 'Preview error', description: e?.message, variant: 'destructive' });
    } finally {
      setLoadingPreview(false);
    }
  };

  // Bulk Manifest Import handlers (preserved BRAG Studio workflow)
  const handleManifestFileUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setManifestText(String(reader.result || ''));
      setValidationReport(null);
    };
    reader.readAsText(file);
  };

  const handleValidateManifest = () => {
    let parsed: any;
    try {
      parsed = JSON.parse(manifestText);
    } catch {
      toast({ title: 'Invalid JSON', description: 'Please check manifest JSON syntax.', variant: 'destructive' });
      return;
    }
    const selectedTopic = CATALOG_DATA.topics.find((t) => t.id === bulkTopicId);
    const report = validateEpisodeImport(
      parsed,
      lessons.map((l) => l.episodeId),
      {
        courseIds: bulkCourseIds,
        topicId: selectedTopic?.id || bulkTopicId,
        topicName: selectedTopic?.name || 'Organization of the Department',
        subjectName: selectedTopic?.subject || 'Post Office Guide Part I',
        updateKind: bulkUpdateKind,
      }
    );
    setValidationReport(report);
  };

  const handleBulkImportDraft = async () => {
    if (!validationReport?.isValidForDraftImport || !validationReport.normalized) {
      toast({ title: 'Validate Manifest First', description: 'Fix blocking validation errors before importing.', variant: 'destructive' });
      return;
    }
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Database not initialized');
      const existing = lessons.find((l) => l.episodeId.toUpperCase() === validationReport.normalized!.episodeId.toUpperCase());
      const draftDoc = buildFirestoreDraftLesson(validationReport.normalized, existing);
      const sanitized = JSON.parse(JSON.stringify(draftDoc));
      await setDoc(doc(db, 'lessons', draftDoc.id), sanitized, { merge: true });
      const normalized = normalizeLessonRecord(draftDoc.id, sanitized);
      setLessons((prev) => [normalized, ...prev.filter((x) => x.id !== draftDoc.id)]);
      toast({ title: 'Episode Imported as DRAFT', description: `${draftDoc.episodeId} saved safely as DRAFT (never auto-published).` });
      setActiveTab('library');
    } catch (e: any) {
      toast({ title: 'Import Failed', description: e?.message, variant: 'destructive' });
    }
  };

  const allSubjects = useMemo(() => Array.from(new Set(CATALOG_DATA.subjects.map((s) => s.name))), []);
  const statusCounts = useMemo(
    () => ({
      all: lessons.length,
      published: lessons.filter((l) => l.status === 'PUBLISHED').length,
      draft: lessons.filter((l) => l.status === 'DRAFT').length,
      archived: lessons.filter((l) => l.status === 'ARCHIVED').length,
    }),
    [lessons]
  );

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Video Class Management</h2>
          <p className="text-sm text-slate-600">
            Upload English, Tamil, and Hindi MP4 classes directly to private Cloudflare R2 storage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => { resetWizard(); setActiveTab('wizard'); }}
            className="bg-[#D62927] hover:bg-[#b82220] text-white"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Upload Video Class
          </Button>
          <Button
            variant={activeTab === 'bulk' ? 'default' : 'outline'}
            onClick={() => setActiveTab('bulk')}
          >
            <FileJson className="h-4 w-4 mr-1.5" /> Import BRAG Manifest
          </Button>
          {activeTab !== 'library' && (
            <Button variant="outline" onClick={() => setActiveTab('library')}>
              Video Class Library ({lessons.length})
            </Button>
          )}
        </div>
      </div>

      {/* Quick Status Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'ALL', label: `Video Class Library (${statusCounts.all})` },
          { key: 'PUBLISHED', label: `Published Classes (${statusCounts.published})` },
          { key: 'DRAFT', label: `Draft Classes (${statusCounts.draft})` },
          { key: 'ARCHIVED', label: `Archived Classes (${statusCounts.archived})` },
        ].map((tab) => {
          const active = activeTab === 'library' && statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab('library');
                setStatusFilter(tab.key);
              }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <R2StorageStatusCard compact />

      {/* TAB 1: VIDEO LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by class title, subject, or topic..."
                  className="pl-9"
                />
              </div>
              <select
                value={examFilter}
                onChange={(e) => setExamFilter(e.target.value)}
                className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
                aria-label="Filter by Examination"
              >
                <option value="ALL">All Exams</option>
                <option value="MTS">MTS</option>
                <option value="POSTMAN">Postman / Mail Guard</option>
                <option value="PA">PA / SA</option>
              </select>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
                aria-label="Filter by Subject"
              >
                <option value="ALL">All Subjects</option>
                {allSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value)}
                className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
                aria-label="Filter by Language"
              >
                <option value="ALL">All Languages</option>
                <option value="English">English</option>
                <option value="Tamil">Tamil</option>
                <option value="Hindi">Hindi</option>
              </select>
              <div className="flex gap-2">
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                  className="h-10 w-1/2 rounded-md border border-slate-200 px-2 text-sm bg-white"
                  aria-label="Filter by Access Tier"
                >
                  <option value="ALL">All Tiers</option>
                  <option value="free">Free</option>
                  <option value="premium">Premium</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-1/2 rounded-md border border-slate-200 px-2 text-sm bg-white"
                  aria-label="Filter by Status"
                >
                  <option value="ALL">All Status</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={loadLessons}>Retry</Button>
            </div>
          )}

          {loadingLessons ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading video classes...
            </div>
          ) : filteredLessons.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-2">
              <Video className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-800">No video classes match your filters</p>
              <p className="text-sm text-slate-500">Click &quot;Add New Video Class&quot; to upload a new lesson directly to Cloudflare R2.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLessons.map((lesson) => {
                const variantEntries = Object.entries(lesson.variants || {}) as [string, any][];
                const totalDuration = variantEntries.reduce((acc, [, v]) => Math.max(acc, Number(v?.durationSeconds || 0)), 0);
                const totalSize = variantEntries.reduce((acc, [, v]) => acc + Number(v?.fileSizeBytes || 0), 0);
                const uploadDateStr = lesson.updatedAt || lesson.createdAt;
                const formattedDate = uploadDateStr
                  ? new Date(uploadDateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : '—';
                const durLabel = totalDuration > 0
                  ? `${Math.floor(totalDuration / 60)}:${String(totalDuration % 60).padStart(2, '0')}`
                  : '—';
                return (
                  <div
                    key={lesson.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="h-16 w-24 rounded-lg bg-slate-100 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center">
                        {lesson.thumbnailUrl ? (
                          <img src={lesson.thumbnailUrl} alt={lesson.title} className="h-full w-full object-cover" />
                        ) : (
                          <Video className="h-6 w-6 text-slate-400" />
                        )}
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn(
                            'text-[11px] font-bold px-2 py-0.5 rounded-full uppercase',
                            lesson.status === 'PUBLISHED' ? 'bg-emerald-100 text-emerald-800' :
                            lesson.status === 'ARCHIVED' ? 'bg-slate-200 text-slate-700' :
                            'bg-amber-100 text-amber-800'
                          )}>
                            {lesson.status}
                          </span>
                          <span className={cn(
                            'text-[11px] font-bold px-2 py-0.5 rounded-full uppercase',
                            lesson.accessTier === 'free' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-900'
                          )}>
                            {lesson.accessTier === 'free' ? 'Free Demo' : 'Complete Course'}
                          </span>
                          <span className="text-xs font-mono text-slate-500">{lesson.episodeId}</span>
                          <span className="text-xs text-slate-500 font-medium">{lesson.subjectName}</span>
                          {lesson.topicName && <span className="text-xs text-slate-400">• {lesson.topicName}</span>}
                          {Array.isArray(lesson.topicIds) && lesson.topicIds.length > 1 && (
                            <span className="text-[11px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                              +{lesson.topicIds.length - 1} mapped topic{lesson.topicIds.length > 2 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 text-base leading-snug">{lesson.title}</h3>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span>Exams: {(lesson.examCategories || []).join(', ') || 'Unassigned'}</span>
                          <span>•</span>
                          <span>Duration: {durLabel}</span>
                          <span>•</span>
                          <span>Size: {totalSize > 0 ? formatBytes(totalSize) : 'R2 Stored'}</span>
                          <span>•</span>
                          <span>Updated: {formattedDate}</span>
                          <span>•</span>
                          <span>
                            Languages:{' '}
                            {variantEntries.length > 0 ? (
                              <span className="font-semibold text-emerald-700">
                                {variantEntries.map(([k, v]) => `${k} (${v?.status || lesson.status})`).join(', ')}
                              </span>
                            ) : (
                              <span className="text-amber-700 font-medium">No video uploaded yet</span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {variantEntries.length > 0 && (
                        <Button size="sm" variant="outline" onClick={() => openLibraryPreview(lesson)}>
                          <Eye className="h-3.5 w-3.5 mr-1" /> Preview
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => startEditLesson(lesson, 0)}>
                        <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit Metadata
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => startEditLesson(lesson, 1)}>
                        <Upload className="h-3.5 w-3.5 mr-1" /> Replace Video
                      </Button>
                      {lesson.status !== 'PUBLISHED' ? (
                        <Button
                          size="sm"
                          className="bg-emerald-700 hover:bg-emerald-800 text-white"
                          onClick={() => handleStatusChange(lesson.id, 'PUBLISHED')}
                        >
                          <Send className="h-3.5 w-3.5 mr-1" /> Publish
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(lesson.id, 'DRAFT')}
                        >
                          Unpublish
                        </Button>
                      )}
                      {lesson.status !== 'ARCHIVED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStatusChange(lesson.id, 'ARCHIVED')}
                          title="Archive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        onClick={() => setConfirmDeleteLesson(lesson)}
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {legacyVideos.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Preserved Legacy YouTube Classes ({legacyVideos.length})
              </p>
              <p className="text-xs text-slate-500">All existing free YouTube classes remain preserved and untouched.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ADD / EDIT VIDEO CLASS WIZARD */}
      {activeTab === 'wizard' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {editingLessonId ? `Edit Video Class: ${title}` : 'Add New Video Class'}
              </h3>
              <p className="text-xs text-slate-500">
                Direct private Cloudflare R2 upload — no developer assistance or terminal commands required.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WIZARD_STEPS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(idx)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors',
                    step === idx ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 0: CLASS DETAILS */}
          {step === 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Class Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Organisation of the Department of Posts"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Applicable Examinations *</label>
                <div className="flex flex-wrap gap-2">
                  {(['MTS', 'POSTMAN', 'PA'] as ExamCode[]).map((ex) => {
                    const selected = examCategories.includes(ex);
                    const label = ex === 'MTS' ? 'MTS' : ex === 'POSTMAN' ? 'Postman / Mail Guard' : 'PA / SA';
                    return (
                      <button
                        key={ex}
                        type="button"
                        onClick={() =>
                          setExamCategories((prev) =>
                            prev.includes(ex) ? prev.filter((x) => x !== ex) : [...prev, ex]
                          )
                        }
                        className={cn(
                          'px-4 py-2 rounded-lg text-sm font-semibold border transition-colors',
                          selected
                            ? 'bg-[#D62927] text-white border-[#D62927]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500">One uploaded video serves all selected exams without duplicating files.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Syllabus Part *</label>
                <select
                  value={part}
                  onChange={(e) => {
                    const nextPart = e.target.value as 'Part A' | 'Part B';
                    setPart(nextPart);
                    const firstSub = CATALOG_DATA.subjects.find((s) => s.part === nextPart);
                    if (firstSub) {
                      setSubjectName(firstSub.name);
                      const firstTopic = CATALOG_DATA.topics.find((t) => t.subject === firstSub.name);
                      if (firstTopic) {
                        setTopicId(firstTopic.id);
                        setTopicName(firstTopic.name);
                      }
                    }
                  }}
                  className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="Part A">Part A — Departmental / Postal Knowledge</option>
                  <option value="Part B">Part B — General Awareness & Arithmetic</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Subject *</label>
                <select
                  value={subjectName}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    setSubjectName(nextSub);
                    const firstTopic = CATALOG_DATA.topics.find((t) => t.subject === nextSub);
                    if (firstTopic) {
                      setTopicId(firstTopic.id);
                      setTopicName(firstTopic.name);
                    }
                  }}
                  className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
                >
                  {subjectsForPart.map((s) => (
                    <option key={s.name} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Topic *</label>
                <select
                  value={topicId}
                  onChange={(e) => {
                    const t = CATALOG_DATA.topics.find((x) => x.id === e.target.value);
                    setTopicId(e.target.value);
                    if (t) setTopicName(t.name);
                  }}
                  className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
                >
                  {topicsForSubject.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Subtopic (Optional)</label>
                {selectedPrimaryTopic && selectedPrimaryTopic.subTopics.length > 0 ? (
                  <select
                    value={subtopicName}
                    onChange={(e) => setSubtopicName(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
                  >
                    <option value="">All / General Topic</option>
                    {selectedPrimaryTopic.subTopics.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={subtopicName}
                    onChange={(e) => setSubtopicName(e.target.value)}
                    placeholder="Optional subtopic"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Chapter Name (Optional)</label>
                <Input
                  value={chapterName}
                  onChange={(e) => setChapterName(e.target.value)}
                  placeholder="e.g., Chapter 1 — Postal Services Board"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Lesson Display Order</label>
                <Input
                  type="number"
                  min={1}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Math.max(1, Number(e.target.value) || 1))}
                  placeholder="1"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  Additional Mapped Syllabus Topics (Optional — Multi-Exam Reuse)
                </label>
                <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-lg p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50">
                  {CATALOG_DATA.topics
                    .filter((t) => t.id !== topicId && t.exams.some((ex) => examCategories.includes(ex)))
                    .slice(0, 40)
                    .map((t) => {
                      const checked = additionalTopicIds.includes(t.id);
                      return (
                        <label key={t.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAdditionalTopicIds((prev) =>
                                checked ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                              )
                            }
                          />
                          <span className="truncate">{t.subject}: {t.name} ({t.exams.join('/')})</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Class Description</label>
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short exam-oriented summary of what students will learn in this class."
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Episode Code (Auto-generated if blank)</label>
                <Input
                  value={episodeId}
                  onChange={(e) => setEpisodeId(e.target.value.toUpperCase())}
                  placeholder="Optional e.g., A-EP002"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">Official Reference (Optional)</label>
                <Input
                  value={officialReference}
                  onChange={(e) => setOfficialReference(e.target.value)}
                  placeholder="e.g., Post Office Guide Part I, Clause 1–5"
                />
              </div>
            </div>
          )}

          {/* STEP 1: TRILINGUAL DIRECT R2 VIDEO, SUBTITLE & THUMBNAIL UPLOADS */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                Upload one language now and add the remaining languages anytime later. Files upload directly to private Cloudflare R2 storage with server verification.
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {([
                  { code: 'EN' as LangCode, label: 'English Video' },
                  { code: 'TA' as LangCode, label: 'Tamil Video (தமிழ்)' },
                  { code: 'HI' as LangCode, label: 'Hindi Video (हिन्दी)' },
                ]).map(({ code, label }) => {
                  const st = variantState[code];
                  return (
                    <div key={code} className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-slate-900 text-sm">{label}</h4>
                        {st.status === 'verified' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verified on R2
                          </span>
                        )}
                      </div>

                      <label className="block">
                        <span className="sr-only">Upload {label} MP4</span>
                        <input
                          type="file"
                          accept="video/mp4,.mp4"
                          data-testid={`video-upload-${code.toLowerCase()}`}
                          onChange={(e) => handleRealVideoUpload(code, e.target.files?.[0])}
                          className="block w-full text-xs text-slate-600 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0F172A] file:text-white hover:file:bg-slate-800 cursor-pointer"
                        />
                      </label>

                      {st.fileName && (
                        <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 space-y-1.5">
                          <div className="font-medium text-slate-800 truncate">{st.fileName}</div>
                          <div className="flex justify-between text-[11px] text-slate-500">
                            <span>
                              {st.status === 'uploading' && st.fileSizeBytes
                                ? `${formatBytes(st.uploadedBytes)} / ${formatBytes(st.fileSizeBytes)}`
                                : st.fileSizeBytes
                                ? formatBytes(st.fileSizeBytes)
                                : 'Stored on R2'}
                            </span>
                            <span>
                              {st.status === 'uploading' && `Uploading ${st.progressPct}%`}
                              {st.status === 'verifying' && 'Verifying on R2...'}
                              {st.status === 'verified' && (st.durationSeconds ? `${st.durationSeconds}s ready` : 'Ready')}
                              {st.status === 'cancelled' && 'Cancelled'}
                              {st.status === 'error' && 'Failed'}
                            </span>
                          </div>
                          {(st.status === 'uploading' || st.status === 'verifying' || st.status === 'verified') && (
                            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                              <div
                                className={cn(
                                  'h-2 transition-all duration-200',
                                  st.status === 'verified' ? 'bg-emerald-600' : 'bg-[#D62927]'
                                )}
                                style={{ width: `${st.progressPct}%` }}
                              />
                            </div>
                          )}
                          {st.status === 'uploading' && (
                            <Button size="sm" variant="outline" onClick={() => handleCancelUpload(code)}>
                              <X className="h-3 w-3 mr-1" /> Cancel Upload
                            </Button>
                          )}
                          {(st.status === 'error' || st.status === 'cancelled') && (
                            <div className="space-y-1.5">
                              {st.errorMsg && <p className={st.status === 'error' ? 'text-red-600' : 'text-amber-700'}>{st.errorMsg}</p>}
                              {st.lastFile && (
                                <Button size="sm" variant="outline" onClick={() => handleRealVideoUpload(code, st.lastFile)}>
                                  <RefreshCw className="h-3 w-3 mr-1" /> Retry Upload
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {st.objectKey && (
                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="text-slate-600 font-medium">Language Status:</span>
                          <select
                            value={st.variantStatus}
                            onChange={(e) =>
                              setVariantState((prev) => ({
                                ...prev,
                                [code]: { ...prev[code], variantStatus: e.target.value as VideoProcessingState },
                              }))
                            }
                            className="h-7 rounded border border-slate-200 px-2 text-xs bg-white"
                            aria-label={`${label} publication status`}
                          >
                            <option value="PUBLISHED">Published</option>
                            <option value="DRAFT">Draft</option>
                            <option value="ARCHIVED">Archived</option>
                          </select>
                        </div>
                      )}

                      {st.previewUrl && (
                        <video
                          src={st.previewUrl}
                          controls
                          playsInline
                          className="w-full aspect-video rounded-lg bg-black"
                        />
                      )}

                      {/* Optional Language Title & Subtitle */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <Input
                          value={st.titleOverride}
                          onChange={(e) =>
                            setVariantState((prev) => ({
                              ...prev,
                              [code]: { ...prev[code], titleOverride: e.target.value },
                            }))
                          }
                          placeholder={`${label} title (optional)`}
                          className="text-xs h-8"
                        />
                        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                          <Subtitles className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">{st.subtitleFileName || 'Upload subtitles (.vtt / .srt)'}</span>
                          <input
                            type="file"
                            accept=".vtt,.srt,text/vtt"
                            className="hidden"
                            onChange={(e) => handleSubtitleUpload(code, e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Thumbnail Upload */}
              <div className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-800">
                    <ImageIcon className="h-4 w-4 text-slate-500" /> Lesson Thumbnail (Optional)
                  </div>
                  <p className="text-xs text-slate-500">Recommended 1280×720 JPG or PNG.</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleThumbnailUpload(e.target.files?.[0])}
                    className="text-xs text-slate-600"
                  />
                  {uploadingThumb && <p className="text-xs text-slate-600">Uploading thumbnail {thumbnailProgress}%...</p>}
                </div>
                {thumbnailPreviewUrl && (
                  <img
                    src={thumbnailPreviewUrl}
                    alt="Thumbnail preview"
                    className="h-20 w-36 object-cover rounded-lg border border-slate-200"
                  />
                )}
              </div>
            </div>
          )}

          {/* STEP 2: PER-LANGUAGE CHAPTER TIMESTAMPS & ACCESS CONTROL */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-800">Access Level *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAccessTier('free')}
                    className={cn(
                      'p-4 rounded-xl border text-left transition-colors',
                      accessTier === 'free' ? 'border-[#D62927] bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    <p className="font-bold text-sm text-slate-900">Free Demonstration Class</p>
                    <p className="text-xs text-slate-600 mt-0.5">Available to all registered students.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccessTier('premium')}
                    className={cn(
                      'p-4 rounded-xl border text-left transition-colors',
                      accessTier === 'premium' ? 'border-[#D62927] bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    <p className="font-bold text-sm text-slate-900">Complete Course Access</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Protected R2 signed URLs + 2-device limit for Complete Course &amp; Legacy Pro subscribers (Test Batch excluded).
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-800">Per-Language Chapter Timestamps</label>
                  <div className="flex gap-1.5">
                    {(['EN', 'TA', 'HI'] as LangCode[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setActiveChapterLang(c)}
                        className={cn(
                          'px-3 py-1 rounded-md text-xs font-semibold',
                          activeChapterLang === c ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {c === 'EN' ? 'English' : c === 'TA' ? 'Tamil' : 'Hindi'}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea
                  rows={5}
                  value={variantState[activeChapterLang].chaptersText}
                  onChange={(e) =>
                    setVariantState((prev) => ({
                      ...prev,
                      [activeChapterLang]: { ...prev[activeChapterLang], chaptersText: e.target.value },
                    }))
                  }
                  placeholder={'0:00 Introduction\n2:30 Core Concept\n10:00 Practice Questions'}
                />
                <p className="text-xs text-slate-500">Format: one chapter per line as `MM:SS Chapter Title`.</p>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW, PREVIEW & PUBLISH */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="font-bold text-slate-900 text-base">{title || '(Untitled)'}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                    {accessTier === 'free' ? 'Free' : 'Premium'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {part} • {subjectName} • {topicName} • Exams: {examCategories.join(', ')}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(['EN', 'TA', 'HI'] as LangCode[]).map((c) => (
                    <span
                      key={c}
                      className={cn(
                        'text-xs px-2.5 py-1 rounded-full font-semibold',
                        variantState[c].objectKey ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'
                      )}
                    >
                      {c}: {variantState[c].objectKey ? `Verified (${variantState[c].variantStatus})` : 'Not uploaded yet'}
                    </span>
                  ))}
                </div>
              </div>

              {(['EN', 'TA', 'HI'] as LangCode[]).some((c) => Boolean(variantState[c].previewUrl)) && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Eye className="h-4 w-4 text-[#D62927]" /> Admin Preview Before Publishing
                    </span>
                    <div className="flex gap-1.5">
                      {(['EN', 'TA', 'HI'] as LangCode[])
                        .filter((c) => Boolean(variantState[c].previewUrl))
                        .map((c) => (
                          <Button
                            key={c}
                            size="sm"
                            variant={wizardPreviewLang === c ? 'default' : 'outline'}
                            onClick={() => setWizardPreviewLang(c)}
                          >
                            {c}
                          </Button>
                        ))}
                    </div>
                  </div>
                  {variantState[wizardPreviewLang]?.previewUrl && (
                    <video
                      src={variantState[wizardPreviewLang].previewUrl!}
                      controls
                      playsInline
                      className="w-full max-w-2xl aspect-video rounded-lg bg-black"
                    />
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => handleSaveLesson('DRAFT')}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Clock className="h-4 w-4 mr-1.5" />}
                  Save as Draft
                </Button>
                <Button
                  className="bg-[#D62927] hover:bg-[#b82220] text-white"
                  disabled={saving}
                  onClick={() => handleSaveLesson('PUBLISHED')}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Send className="h-4 w-4 mr-1.5" />}
                  Publish Video Class
                </Button>
              </div>
            </div>
          )}

          {/* Wizard Footer Nav */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            {step < WIZARD_STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}>
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setActiveTab('library')}>Cancel</Button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PRESERVED BRAG STUDIO BULK EPISODE IMPORT */}
      {activeTab === 'bulk' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Import BRAG Studio Episode Manifest (DRAFT Only)</h3>
            <p className="text-xs text-slate-500">
              Bulk imports always save as DRAFT and prevent duplicate episode records. Manual uploads do not require a manifest.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Target Topic</label>
              <select
                value={bulkTopicId}
                onChange={(e) => setBulkTopicId(e.target.value)}
                className="w-full h-10 mt-1 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                {CATALOG_DATA.topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.subject} — {t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Upload Manifest JSON</label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => handleManifestFileUpload(e.target.files?.[0])}
                className="block w-full mt-1 text-xs"
              />
            </div>
          </div>
          <Textarea rows={10} value={manifestText} onChange={(e) => setManifestText(e.target.value)} className="font-mono text-xs" />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleValidateManifest}>Validate Manifest</Button>
            <Button
              disabled={!validationReport?.isValidForDraftImport}
              onClick={handleBulkImportDraft}
              className="bg-[#0F172A] text-white"
            >
              Import as DRAFT
            </Button>
          </div>
          {validationReport && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-bold">
                Validation: {validationReport.isValidForDraftImport ? 'Ready for DRAFT import' : 'Blocking errors found'}
              </p>
              {validationReport.blockingErrors.map((e, i) => (
                <p key={i} className="text-red-600">• {e.message}</p>
              ))}
              {validationReport.warnings.map((w, i) => (
                <p key={i} className="text-amber-700">• {w.message}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIDEO PREVIEW MODAL */}
      {previewLesson && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{previewLesson.title}</h3>
                <p className="text-xs text-slate-500">Admin Private R2 Preview (Short-lived Signed URL)</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setPreviewLesson(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              {(Object.keys(previewLesson.variants || {}) as ContentLanguage[]).map((lang) => (
                <Button
                  key={lang}
                  size="sm"
                  variant={previewLang === lang ? 'default' : 'outline'}
                  onClick={() => loadAdminPreviewStream(previewLesson, lang)}
                >
                  {lang}
                </Button>
              ))}
            </div>
            {loadingPreview ? (
              <div className="aspect-video bg-slate-100 rounded-xl flex items-center justify-center text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading private R2 preview...
              </div>
            ) : previewSignedUrl ? (
              <video src={previewSignedUrl} controls playsInline className="w-full aspect-video rounded-xl bg-black" />
            ) : (
              <div className="aspect-video bg-slate-100 rounded-xl flex items-center justify-center text-sm text-slate-500">
                Preview not available for this language.
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTROLLED DELETE CONFIRMATION MODAL */}
      {confirmDeleteLesson && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-red-600 font-bold">
              <AlertTriangle className="h-5 w-5" /> Confirm Video Deletion
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete <strong>{confirmDeleteLesson.title}</strong>? Students will immediately lose access to this lesson. Any R2 video files shared by other lessons will be preserved automatically.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmDeleteLesson(null)}>Cancel</Button>
              <Button variant="destructive" onClick={() => handleDeleteLesson(confirmDeleteLesson)}>
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
