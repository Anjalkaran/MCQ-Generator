"use client";

import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Upload,
  CheckCircle2,
  Eye,
  Archive,
  Send,
  AlertTriangle,
  Trash2,
  Clock,
  Loader2,
  Search,
  Edit3,
  RefreshCw,
  FileText,
  X,
} from 'lucide-react';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
import type { Topic, StudyMaterial, Category } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT } from '@/lib/exam-blueprints';

type ExamCode = 'MTS' | 'POSTMAN' | 'PA';

export const MATERIAL_CATEGORIES = [
  'Comprehensive Notes',
  'Quick Revision Notes',
  'Memory Shortcuts',
  'Practice Questions',
  'Mock Test Question Papers',
  'Detailed Answer Explanations',
  'Previous Year Question Papers',
  'Official Rules and Circulars',
  'Latest Amendments',
  'Other Study Materials',
] as const;

interface CatalogTopic {
  id: string;
  name: string;
  subject: string;
  part: 'Part A' | 'Part B';
}

const CATALOG = (() => {
  const subjects = new Map<string, { name: string; part: 'Part A' | 'Part B' }>();
  const topics: CatalogTopic[] = [];
  const seen = new Set<string>();
  for (const bp of [MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT]) {
    for (const part of bp.parts || []) {
      const partLabel: 'Part A' | 'Part B' = String(part.partName || '').toLowerCase().includes('b') ? 'Part B' : 'Part A';
      for (const sec of part.sections || []) {
        if (!subjects.has(sec.sectionName)) {
          subjects.set(sec.sectionName, { name: sec.sectionName, part: partLabel });
        }
        for (const t of sec.topics || []) {
          if (!seen.has(t.id)) {
            seen.add(t.id);
            topics.push({ id: t.id, name: t.name, subject: sec.sectionName, part: partLabel });
          }
        }
      }
    }
  }
  return { subjects: Array.from(subjects.values()), topics };
})();

interface RichMaterial {
  id: string;
  title: string;
  fileName: string;
  description: string;
  examCategories: ExamCode[];
  part: 'Part A' | 'Part B';
  subjectName: string;
  topicId: string;
  topicName: string;
  chapterName: string;
  language: 'English' | 'Tamil' | 'Hindi';
  materialCategory: string;
  accessTier: 'free' | 'pro' | 'premium';
  relatedLessonId: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  storageProvider: 'cloudflare_r2' | 'legacy';
  objectKey: string;
  content: string;
  sizeBytes: number;
  updatedAt?: string;
}

function normalizeMaterial(id: string, raw: any, legacyTopics: Topic[]): RichMaterial {
  const s = raw && typeof raw === 'object' ? raw : {};
  const legacyTopic = legacyTopics.find((t) => t.id === s.topicId);
  const title = s.title || s.fileName || legacyTopic?.title || 'Untitled Study Material';
  const examCats: ExamCode[] =
    Array.isArray(s.examCategories) && s.examCategories.length > 0
      ? s.examCategories
      : Array.isArray(legacyTopic?.examCategories) && legacyTopic.examCategories.length > 0
      ? (legacyTopic.examCategories as ExamCode[])
      : ['MTS'];

  return {
    id,
    title: String(title),
    fileName: String(s.fileName || title),
    description: String(s.description || ''),
    examCategories: examCats,
    part: s.part === 'Part B' ? 'Part B' : 'Part A',
    subjectName: String(s.subjectName || 'Post Office Guide Part I'),
    topicId: String(s.topicId || 'MTS-PA-S1-T1'),
    topicName: String(s.topicName || legacyTopic?.title || 'General'),
    chapterName: String(s.chapterName || ''),
    language: s.language === 'Tamil' || s.language === 'Hindi' ? s.language : 'English',
    materialCategory: String(s.materialCategory || 'Comprehensive Notes'),
    accessTier: s.accessTier === 'premium' ? 'premium' : s.accessTier === 'pro' ? 'pro' : 'free',
    relatedLessonId: String(s.relatedLessonId || ''),
    status: s.status === 'DRAFT' || s.status === 'ARCHIVED' ? s.status : 'PUBLISHED',
    storageProvider: s.storageProvider === 'cloudflare_r2' ? 'cloudflare_r2' : 'legacy',
    objectKey: String(s.objectKey || ''),
    content: String(s.content || ''),
    sizeBytes: Number(s.sizeBytes || 0),
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : undefined,
  };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function uploadPdfWithProgress(uploadURL: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadURL, true);
    xhr.setRequestHeader('Content-Type', 'application/pdf');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) {
        onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`PDF upload failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error('Network/CORS error uploading PDF. Please retry.'));
    xhr.send(file);
  });
}

interface StudyMaterialManagementProps {
  initialTopics: Topic[];
  initialMaterials: StudyMaterial[];
  initialCategories: Category[];
  initialView?: 'library' | 'form';
}

export function StudyMaterialManagement({
  initialTopics,
  initialMaterials,
  initialView = 'library',
}: StudyMaterialManagementProps) {
  const { toast } = useToast();
  const [view, setView] = useState<'library' | 'form'>(initialView);
  useEffect(() => {
    setView(initialView);
  }, [initialView]);
  const [materials, setMaterials] = useState<RichMaterial[]>(() =>
    (Array.isArray(initialMaterials) ? initialMaterials : []).map((m) => normalizeMaterial(m.id, m, initialTopics || []))
  );
  const [lessons, setLessons] = useState<{ id: string; title: string; episodeId: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [examFilter, setExamFilter] = useState('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [langFilter, setLangFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [examCategories, setExamCategories] = useState<ExamCode[]>(['MTS', 'POSTMAN', 'PA']);
  const [part, setPart] = useState<'Part A' | 'Part B'>('Part A');
  const [subjectName, setSubjectName] = useState('Post Office Guide Part I');
  const [topicId, setTopicId] = useState('MTS-PA-S1-T1');
  const [topicName, setTopicName] = useState('Organization of the Department');
  const [chapterName, setChapterName] = useState('');
  const [language, setLanguage] = useState<'English' | 'Tamil' | 'Hindi'>('English');
  const [materialCategory, setMaterialCategory] = useState<string>('Comprehensive Notes');
  const [accessTier, setAccessTier] = useState<'free' | 'pro' | 'premium'>('free');
  const [relatedLessonId, setRelatedLessonId] = useState('');
  const [saving, setSaving] = useState(false);

  // PDF upload state
  const [pdfObjectKey, setPdfObjectKey] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfSizeBytes, setPdfSizeBytes] = useState(0);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'uploading' | 'verifying' | 'verified' | 'error'>('idle');
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [lastPdfFile, setLastPdfFile] = useState<File | null>(null);

  // Modals
  const [previewMaterial, setPreviewMaterial] = useState<{ title: string; url: string } | null>(null);
  const [confirmDeleteMat, setConfirmDeleteMat] = useState<RichMaterial | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const db = getFirebaseDb();
      if (!db) return;
      const [matSnap, lessonSnap] = await Promise.all([
        getDocs(collection(db, 'studyMaterials')),
        getDocs(collection(db, 'lessons')),
      ]);
      setMaterials(matSnap.docs.map((d) => normalizeMaterial(d.id, d.data(), initialTopics || [])));
      setLessons(
        lessonSnap.docs.map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            title: String(data.title || d.id),
            episodeId: String(data.episodeId || d.id),
          };
        })
      );
    } catch (e: any) {
      toast({ title: 'Load failed', description: e?.message || 'Unable to load study materials.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const subjectsForPart = useMemo(() => {
    const f = CATALOG.subjects.filter((s) => s.part === part);
    return f.length > 0 ? f : CATALOG.subjects;
  }, [part]);

  const topicsForSubject = useMemo(() => {
    const f = CATALOG.topics.filter((t) => t.subject === subjectName);
    return f.length > 0 ? f : CATALOG.topics;
  }, [subjectName]);

  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      if (categoryFilter !== 'ALL' && m.materialCategory !== categoryFilter) return false;
      if (examFilter !== 'ALL' && !(m.examCategories || []).includes(examFilter as ExamCode)) return false;
      if (subjectFilter !== 'ALL' && m.subjectName !== subjectFilter) return false;
      if (langFilter !== 'ALL' && m.language !== langFilter) return false;
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.subjectName.toLowerCase().includes(q) ||
          m.topicName.toLowerCase().includes(q) ||
          m.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [materials, categoryFilter, examFilter, subjectFilter, langFilter, statusFilter, searchQuery]);

  const getIdToken = async () => {
    const auth = getFirebaseAuth();
    const token = await auth?.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator session expired. Please refresh and sign in again.');
    return token;
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setExamCategories(['MTS', 'POSTMAN', 'PA']);
    setPart('Part A');
    setSubjectName('Post Office Guide Part I');
    setTopicId('MTS-PA-S1-T1');
    setTopicName('Organization of the Department');
    setChapterName('');
    setLanguage('English');
    setMaterialCategory('Comprehensive Notes');
    setAccessTier('free');
    setRelatedLessonId('');
    setPdfObjectKey('');
    setPdfFileName('');
    setPdfSizeBytes(0);
    setPdfProgress(0);
    setPdfStatus('idle');
    setPdfError(null);
    setPdfPreviewUrl(null);
    setLastPdfFile(null);
  };

  const startEdit = (m: RichMaterial) => {
    setEditingId(m.id);
    setTitle(m.title);
    setDescription(m.description);
    setExamCategories(m.examCategories.length ? m.examCategories : ['MTS']);
    setPart(m.part);
    setSubjectName(m.subjectName);
    setTopicId(m.topicId);
    setTopicName(m.topicName);
    setChapterName(m.chapterName);
    setLanguage(m.language);
    setMaterialCategory(m.materialCategory);
    setAccessTier(m.accessTier);
    setRelatedLessonId(m.relatedLessonId);
    setPdfObjectKey(m.objectKey);
    setPdfFileName(m.fileName);
    setPdfSizeBytes(m.sizeBytes);
    setPdfProgress(m.objectKey ? 100 : 0);
    setPdfStatus(m.objectKey ? 'verified' : 'idle');
    setPdfError(null);
    setPdfPreviewUrl(null);
    setView('form');
  };

  const handleRealPdfUpload = async (file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast({ title: 'PDF Required', description: 'Please select a valid .pdf file.', variant: 'destructive' });
      return;
    }

    setPdfFileName(file.name);
    setPdfSizeBytes(file.size);
    setPdfProgress(2);
    setPdfStatus('uploading');
    setPdfError(null);
    setLastPdfFile(file);

    try {
      const idToken = await getIdToken();
      const urlRes = await fetch('/api/study-material/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ action: 'create_upload_url', fileName: file.name, language }),
      });
      const urlData = await urlRes.json();
      if (!urlRes.ok || !urlData.uploadURL) {
        throw new Error(urlData.error || 'Could not obtain private PDF upload URL.');
      }

      await uploadPdfWithProgress(urlData.uploadURL, file, setPdfProgress);

      setPdfStatus('verifying');
      const verRes = await fetch('/api/study-material/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ action: 'verify', objectKey: urlData.objectKey }),
      });
      const verData = await verRes.json();
      if (!verRes.ok || !verData.verified) {
        throw new Error(verData.error || 'Uploaded PDF could not be verified.');
      }

      setPdfObjectKey(urlData.objectKey);
      setPdfSizeBytes(verData.sizeBytes || file.size);
      setPdfPreviewUrl(verData.previewUrl || null);
      setPdfStatus('verified');
      setPdfProgress(100);
      toast({ title: 'PDF Uploaded & Verified', description: `${file.name} (${formatBytes(verData.sizeBytes || file.size)}) stored privately.` });
    } catch (e: any) {
      setPdfStatus('error');
      setPdfError(e?.message || 'PDF upload failed.');
      toast({ title: 'PDF Upload Failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleSaveMaterial = async (status: 'DRAFT' | 'PUBLISHED') => {
    if (!title.trim()) {
      toast({ title: 'Material Title Required', description: 'Please enter a clear title for the study material.', variant: 'destructive' });
      return;
    }
    if (examCategories.length === 0) {
      toast({ title: 'Select Examination', description: 'Select at least one exam category.', variant: 'destructive' });
      return;
    }
    if (!pdfObjectKey && !editingId) {
      toast({ title: 'Upload PDF Required', description: 'Select and upload a PDF file from your computer first.', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore not initialized');
      const id = editingId || `mat-${Date.now().toString(36)}`;
      const existing = materials.find((x) => x.id === id);

      const payload: Record<string, any> = {
        id,
        title: title.trim(),
        fileName: pdfFileName || `${title.trim()}.pdf`,
        fileType: 'application/pdf',
        description: description.trim(),
        examCategories,
        part,
        subjectName,
        topicId,
        topicName,
        chapterName: chapterName.trim(),
        language,
        materialCategory,
        accessTier,
        relatedLessonId: relatedLessonId.trim(),
        status,
        storageProvider: pdfObjectKey ? 'cloudflare_r2' : existing?.storageProvider || 'legacy',
        objectKey: pdfObjectKey || existing?.objectKey || '',
        content: existing?.content || '',
        sizeBytes: pdfSizeBytes || existing?.sizeBytes || 0,
        uploadedAt: existing?.updatedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const sanitized = JSON.parse(JSON.stringify(payload));
      await setDoc(doc(db, 'studyMaterials', id), sanitized, { merge: true });
      const normalized = normalizeMaterial(id, sanitized, initialTopics || []);
      setMaterials((prev) => [normalized, ...prev.filter((x) => x.id !== id)]);
      toast({
        title: status === 'PUBLISHED' ? 'Study Material Published' : 'Saved as Draft',
        description: `${normalized.title} (${normalized.language})`,
      });
      resetForm();
      setView('library');
    } catch (e: any) {
      toast({ title: 'Save Failed', description: e?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED') => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await updateDoc(doc(db, 'studyMaterials', id), { status: nextStatus, updatedAt: new Date().toISOString() });
      setMaterials((prev) => prev.map((m) => (m.id === id ? { ...m, status: nextStatus } : m)));
      toast({ title: `Material status updated to ${nextStatus}` });
    } catch (e: any) {
      toast({ title: 'Update failed', description: e?.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await deleteDoc(doc(db, 'studyMaterials', id));
      setMaterials((prev) => prev.filter((m) => m.id !== id));
      setConfirmDeleteMat(null);
      toast({ title: 'Study material deleted' });
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e?.message, variant: 'destructive' });
    }
  };

  const openPdfPreview = async (m: RichMaterial) => {
    try {
      const idToken = await getIdToken();
      const res = await fetch('/api/study-material/access-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ materialId: m.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Unable to generate PDF preview URL.');
      }
      setPreviewMaterial({ title: m.title, url: data.url });
    } catch (e: any) {
      toast({ title: 'Preview failed', description: e?.message, variant: 'destructive' });
    }
  };

  const allSubjects = useMemo(() => Array.from(new Set(CATALOG.subjects.map((s) => s.name))), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Study Material Management</h2>
          <p className="text-sm text-slate-600">
            Upload protected PDF notes, shortcuts, PYQs, and amendments directly from your computer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => { resetForm(); setView('form'); }}
            className="bg-[#D62927] hover:bg-[#b82220] text-white"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Add Study Material
          </Button>
          {view !== 'library' && (
            <Button variant="outline" onClick={() => setView('library')}>
              Study Material Library ({materials.length})
            </Button>
          )}
        </div>
      </div>

      {/* LIBRARY VIEW */}
      {view === 'library' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search study materials by title, subject, topic..."
                  className="pl-9"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
              >
                <option value="ALL">All Categories</option>
                {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={examFilter}
                onChange={(e) => setExamFilter(e.target.value)}
                className="h-10 rounded-md border border-slate-200 px-3 text-sm bg-white"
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
              >
                <option value="ALL">All Subjects</option>
                {allSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <div className="flex gap-2">
                <select
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value)}
                  className="h-10 w-1/2 rounded-md border border-slate-200 px-2 text-sm bg-white"
                >
                  <option value="ALL">All Lang</option>
                  <option value="English">English</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Hindi">Hindi</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-1/2 rounded-md border border-slate-200 px-2 text-sm bg-white"
                >
                  <option value="ALL">All Status</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading study materials...
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-2">
              <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="font-semibold text-slate-800">No study materials found</p>
              <p className="text-sm text-slate-500">Click &quot;Add Study Material&quot; to upload a PDF directly from your computer.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMaterials.map((m) => (
                <div key={m.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn(
                        'text-[11px] font-bold px-2 py-0.5 rounded-full uppercase',
                        m.status === 'PUBLISHED' ? 'bg-emerald-100 text-emerald-800' :
                        m.status === 'ARCHIVED' ? 'bg-slate-200 text-slate-700' :
                        'bg-amber-100 text-amber-800'
                      )}>
                        {m.status}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {m.materialCategory}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                        {m.language}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-900 uppercase">
                        {m.accessTier}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">{m.title}</h3>
                    <p className="text-xs text-slate-600">
                      {m.part} • {m.subjectName} • {m.topicName} • Exams: {m.examCategories.join(', ')}
                      {m.sizeBytes > 0 && ` • ${formatBytes(m.sizeBytes)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => openPdfPreview(m)}>
                      <Eye className="h-3.5 w-3.5 mr-1" /> Preview PDF
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => startEdit(m)}>
                      <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit / Replace
                    </Button>
                    {m.status !== 'PUBLISHED' ? (
                      <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800 text-white" onClick={() => handleStatusChange(m.id, 'PUBLISHED')}>
                        <Send className="h-3.5 w-3.5 mr-1" /> Publish
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => handleStatusChange(m.id, 'DRAFT')}>
                        Unpublish
                      </Button>
                    )}
                    {m.status !== 'ARCHIVED' && (
                      <Button size="sm" variant="ghost" onClick={() => handleStatusChange(m.id, 'ARCHIVED')} title="Archive">
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmDeleteMat(m)} title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT STUDY MATERIAL FORM */}
      {view === 'form' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-lg font-bold text-slate-900">
              {editingId ? `Edit Study Material: ${title}` : 'Add Study Material'}
            </h3>
            <p className="text-xs text-slate-500">
              Standalone PDF upload supported — no associated video class or manifest required.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Study Material Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Post Office Guide Part I — Quick Revision Notes"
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
                        selected ? 'bg-[#D62927] text-white border-[#D62927]' : 'bg-white text-slate-700 border-slate-300'
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Syllabus Part *</label>
              <select
                value={part}
                onChange={(e) => {
                  const p = e.target.value as 'Part A' | 'Part B';
                  setPart(p);
                  const sub = CATALOG.subjects.find((s) => s.part === p);
                  if (sub) {
                    setSubjectName(sub.name);
                    const top = CATALOG.topics.find((t) => t.subject === sub.name);
                    if (top) { setTopicId(top.id); setTopicName(top.name); }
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
                  setSubjectName(e.target.value);
                  const top = CATALOG.topics.find((t) => t.subject === e.target.value);
                  if (top) { setTopicId(top.id); setTopicName(top.name); }
                }}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                {subjectsForPart.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Topic *</label>
              <select
                value={topicId}
                onChange={(e) => {
                  const t = CATALOG.topics.find((x) => x.id === e.target.value);
                  setTopicId(e.target.value);
                  if (t) setTopicName(t.name);
                }}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                {topicsForSubject.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Chapter (Optional)</label>
              <Input value={chapterName} onChange={(e) => setChapterName(e.target.value)} placeholder="e.g., Chapter 1 — PSB" />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Material Category *</label>
              <select
                value={materialCategory}
                onChange={(e) => setMaterialCategory(e.target.value)}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Language *</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'English' | 'Tamil' | 'Hindi')}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="English">English</option>
                <option value="Tamil">Tamil (தமிழ்)</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Membership Access *</label>
              <select
                value={accessTier}
                onChange={(e) => setAccessTier(e.target.value as 'free' | 'pro' | 'premium')}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="free">Free (All Registered Students)</option>
                <option value="pro">Pro — Test Series & Premium</option>
                <option value="premium">Premium — Video + Test Series Only</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Related Video Class (Optional)</label>
              <select
                value={relatedLessonId}
                onChange={(e) => setRelatedLessonId(e.target.value)}
                className="w-full h-10 rounded-md border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Standalone Study Material (No linked video)</option>
                {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-sm font-semibold text-slate-800">Description</label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief summary of this PDF." />
            </div>

            {/* REAL PRIVATE PDF UPLOAD BOX */}
            <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#D62927]" /> Select PDF File from Computer *
                </span>
                {pdfStatus === 'verified' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Stored & Verified Privately
                  </span>
                )}
              </div>

              <input
                type="file"
                accept="application/pdf,.pdf"
                data-testid="study-material-pdf-upload"
                onChange={(e) => handleRealPdfUpload(e.target.files?.[0])}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0F172A] file:text-white hover:file:bg-slate-800 cursor-pointer"
              />

              {pdfFileName && (
                <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                  <div className="flex justify-between font-medium text-slate-800">
                    <span className="truncate">{pdfFileName}</span>
                    <span>{formatBytes(pdfSizeBytes)}</span>
                  </div>
                  {(pdfStatus === 'uploading' || pdfStatus === 'verifying' || pdfStatus === 'verified') && (
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div
                        className={cn('h-2 transition-all', pdfStatus === 'verified' ? 'bg-emerald-600' : 'bg-[#D62927]')}
                        style={{ width: `${pdfProgress}%` }}
                      />
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    {pdfStatus === 'uploading' && `Uploading PDF (${pdfProgress}%)...`}
                    {pdfStatus === 'verifying' && 'Verifying private storage...'}
                    {pdfStatus === 'verified' && 'PDF verified. Protected short-lived signed URLs will be issued to eligible students.'}
                  </div>
                  {pdfStatus === 'error' && (
                    <div className="space-y-1.5">
                      <p className="text-red-600">{pdfError}</p>
                      {lastPdfFile && (
                        <Button size="sm" variant="outline" onClick={() => handleRealPdfUpload(lastPdfFile)}>
                          <RefreshCw className="h-3 w-3 mr-1" /> Retry PDF Upload
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {pdfPreviewUrl && (
                <div className="pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewMaterial({ title: title || pdfFileName, url: pdfPreviewUrl })}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1.5" /> Preview Uploaded PDF
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setView('library')}>Cancel</Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={saving} onClick={() => handleSaveMaterial('DRAFT')}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Clock className="h-4 w-4 mr-1.5" />}
                Save as Draft
              </Button>
              <Button className="bg-[#D62927] hover:bg-[#b82220] text-white" disabled={saving} onClick={() => handleSaveMaterial('PUBLISHED')}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Send className="h-4 w-4 mr-1.5" />}
                Publish Study Material
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PDF PREVIEW MODAL */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full h-[85vh] flex flex-col p-4 gap-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{previewMaterial.title}</h3>
                <p className="text-xs text-slate-500">Protected Private PDF Preview (Short-lived Signed URL)</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setPreviewMaterial(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <iframe src={previewMaterial.url} title={previewMaterial.title} className="w-full flex-1 rounded-lg border border-slate-200" />
          </div>
        </div>
      )}

      {/* CONTROLLED DELETE CONFIRMATION */}
      {confirmDeleteMat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-red-600 font-bold">
              <AlertTriangle className="h-5 w-5" /> Confirm Study Material Deletion
            </div>
            <p className="text-sm text-slate-600">
              Delete <strong>{confirmDeleteMat.title}</strong>? Students will immediately lose access.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmDeleteMat(null)}>Cancel</Button>
              <Button variant="destructive" onClick={() => handleDelete(confirmDeleteMat.id)}>Delete Permanently</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
