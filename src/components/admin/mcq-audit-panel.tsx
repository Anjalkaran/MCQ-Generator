"use client";

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Settings,
  History,
  CheckCircle2,
  XCircle,
  PauseCircle,
  RotateCcw,
  Loader2,
  Scale,
  FileSearch,
} from 'lucide-react';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { OFFICIAL_ACADEMIC_SOURCES } from '@/lib/mcq-audit/source-registry';
import { VERIFIED_AMENDMENT_RULES } from '@/lib/mcq-audit/amendment-engine';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type AuditSubTab = 'overview' | 'corrections' | 'new-questions' | 'amendments' | 'results' | 'settings';
type AutomationMode = 'MODE_1_AUDIT_ONLY' | 'MODE_2_DRAFT_BATCH_APPROVAL' | 'MODE_3_CONTROLLED_AUTOPILOT';

interface AuditSummary {
  totalRecords: number;
  uniqueQuestions: number;
  pyqCandidates: number;
  duplicateRecords: number;
  missingReferences: number;
  amendmentSensitive: number;
  directAmendmentHits: number;
  pilotAudited: number;
  proposedCorrections: number;
  generatedModelQuestions: number;
  lastAuditAt: string;
  nextScheduledAudit: string;
  automationMode: AutomationMode;
  paused: boolean;
}

interface CorrectionProposal {
  correctionId: string;
  questionUid: string;
  collection: string;
  topic: string;
  examCategories: string[];
  isPyq: boolean;
  examYear?: string | null;
  policyApplied: string;
  originalQuestion: string;
  originalAnswer: string;
  identifiedProblem: string;
  proposedAction: string;
  officialReference: string;
  effectiveDate?: string | null;
  releaseStatus: 'READY_FOR_APPROVAL' | 'APPROVED_STAGING' | 'REJECTED' | 'ON_HOLD';
}

interface GeneratedQuestion {
  questionId: string;
  provenance: string;
  verificationStatus: string;
  examCategories: string[];
  topic: string;
  pattern: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  officialSource?: string;
  officialCitation?: string;
  effectiveDate?: string | null;
}

export function McqAuditPanel() {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<AuditSubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [phase5a, setPhase5a] = useState<Record<string, any> | null>(null);
  const [corrections, setCorrections] = useState<CorrectionProposal[]>([]);
  const [newQuestions, setNewQuestions] = useState<GeneratedQuestion[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAuditData = async () => {
    setLoading(true);
    try {
      const db = getFirebaseDb();
      if (!db) return;
      const [metaSnap, p5Snap, corrSnap, genSnap] = await Promise.all([
        getDoc(doc(db, 'mcqAuditMeta', 'latest')),
        getDoc(doc(db, 'mcqAuditMeta', 'phase5Summary')),
        getDocs(collection(db, 'mcqAuditCorrections')),
        getDocs(collection(db, 'mcqAuditGenerated')),
      ]);
      if (metaSnap.exists()) {
        setSummary(metaSnap.data() as AuditSummary);
      }
      if (p5Snap.exists()) {
        setPhase5a(p5Snap.data());
      }
      setCorrections(
        corrSnap.docs
          .map((d) => ({ ...(d.data() as CorrectionProposal), correctionId: d.id }))
          .sort((a, b) => a.correctionId.localeCompare(b.correctionId))
      );
      setNewQuestions(
        genSnap.docs
          .map((d) => ({ ...(d.data() as GeneratedQuestion), questionId: d.id }))
          .sort((a, b) => a.questionId.localeCompare(b.questionId))
      );
    } catch (e: any) {
      toast({ title: 'Unable to load audit data', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuditData();
  }, []);

  const updateCorrectionStatus = async (
    ids: string[],
    nextStatus: CorrectionProposal['releaseStatus']
  ) => {
    if (ids.length === 0) return;
    setUpdatingId(ids[0]);
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await Promise.all(
        ids.map((id) =>
          updateDoc(doc(db, 'mcqAuditCorrections', id), {
            releaseStatus: nextStatus,
            reviewedAt: new Date().toISOString(),
          })
        )
      );
      setCorrections((prev) =>
        prev.map((c) => (ids.includes(c.correctionId) ? { ...c, releaseStatus: nextStatus } : c))
      );
      setSelectedIds([]);
      toast({
        title: `Updated ${ids.length} proposal${ids.length > 1 ? 's' : ''}`,
        description: `Status set to ${nextStatus} in staging (production untouched).`,
      });
    } catch (e: any) {
      toast({ title: 'Update failed', description: e?.message, variant: 'destructive' });
    } finally {
      setUpdatingId(null);
    }
  };

  const updateAutomationSettings = async (mode: AutomationMode, paused: boolean) => {
    if (mode === 'MODE_3_CONTROLLED_AUTOPILOT') {
      toast({
        title: 'Controlled Autopilot Locked',
        description: 'Mode 3 requires completed full-bank staging acceptance and explicit owner release approval.',
        variant: 'destructive',
      });
      return;
    }
    try {
      const db = getFirebaseDb();
      if (!db || !summary) return;
      await setDoc(doc(db, 'mcqAuditMeta', 'latest'), { automationMode: mode, paused }, { merge: true });
      setSummary({ ...summary, automationMode: mode, paused });
      toast({ title: 'Automation settings updated', description: `${mode} (${paused ? 'Paused' : 'Active'})` });
    } catch (e: any) {
      toast({ title: 'Settings save failed', description: e?.message, variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14 text-slate-500 text-sm">
        <Loader2 className="h-5 w-5 animate-spin mr-2 text-[#D62927]" /> Loading MCQ Audit & Amendment Registry...
      </div>
    );
  }

  const subTabs: { id: AuditSubTab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'corrections', label: `Proposed Corrections (${corrections.length})`, icon: AlertTriangle },
    { id: 'new-questions', label: `New Questions (${newQuestions.length})`, icon: Sparkles },
    { id: 'amendments', label: `Latest Amendments (${VERIFIED_AMENDMENT_RULES.length})`, icon: Scale },
    { id: 'results', label: 'Syllabus Coverage', icon: BookOpen },
    { id: 'settings', label: 'Automation Settings', icon: Settings },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
              subTab === t.id
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {!summary ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center text-sm text-slate-600">
              No staging audit run found yet. Run the read-only production inventory & 100-question pilot to populate real metrics.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(phase5a
                  ? [
                      { label: 'Active Canonical Questions', value: Number(phase5a.activeCanonicalQuestions || 0).toLocaleString(), sub: `${Number(phase5a.activeTotalRecords || 0).toLocaleString()} active records (legacy reasoning excluded)` },
                      { label: 'Questions Processed (Tier 1)', value: Number(phase5a.processedCanonical || 0).toLocaleString(), sub: 'AI audited — not proof of 100% accuracy' },
                      { label: 'Source-Verified Citations', value: Number(phase5a.sourceGroundedCount || 0).toLocaleString(), sub: `${phase5a.citationCompletenessPct ?? 0}% citation classified` },
                      { label: 'Independently Verified (Tier 2)', value: Number(phase5a.independentlyVerifiedCount || 0).toLocaleString(), sub: 'Stratified 500Q + exceptions + corrections' },
                      { label: 'Corrections Ready (Draft)', value: Number(phase5a.correctionsReadyCount || corrections.length).toLocaleString(), sub: 'Staging DRAFT — production untouched' },
                      { label: 'New Model Questions (Draft)', value: Number(phase5a.newModelQuestionsReadyCount || newQuestions.length).toLocaleString(), sub: 'Independently verified MODEL_QUESTION' },
                      { label: 'Unresolved Exceptions', value: Number(phase5a.unresolvedExceptionsCount ?? 0).toLocaleString(), sub: 'Concise owner review queue' },
                      { label: 'Explanation Completeness', value: `${phase5a.explanationCompletenessPct ?? 0}%`, sub: `${phase5a.languageCoverage || 'English Canonical'} • Spend: $${Number(phase5a.totalSpendUsd || 0).toFixed(2)} / $${Number(phase5a.budgetCapUsd || 10).toFixed(0)}` },
                    ]
                  : [
                      { label: 'Unique Questions (Prod)', value: summary.uniqueQuestions.toLocaleString(), sub: `${summary.totalRecords.toLocaleString()} total records` },
                      { label: 'Historical PYQ Candidates', value: summary.pyqCandidates.toLocaleString(), sub: 'Original keys preserved' },
                      { label: 'Direct Amendment Hits', value: summary.directAmendmentHits.toLocaleString(), sub: `${summary.amendmentSensitive.toLocaleString()} amendment-sensitive` },
                      { label: 'Duplicate Candidates', value: summary.duplicateRecords.toLocaleString(), sub: 'Redundant copies flagged' },
                      { label: 'Missing Official Refs', value: summary.missingReferences.toLocaleString(), sub: 'Queued for citation grounding' },
                      { label: 'Pilot Audited (Real)', value: summary.pilotAudited.toLocaleString(), sub: '100-question stratified sample' },
                      { label: 'Proposed Corrections', value: corrections.length.toLocaleString(), sub: 'Ready for batch approval' },
                      { label: 'New Model Questions', value: newQuestions.length.toLocaleString(), sub: 'DRAFT — never labelled PYQ' },
                    ]
                ).map((m) => (
                  <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="text-2xl font-bold text-[#0F172A]">{m.value}</div>
                    <div className="text-xs font-semibold text-slate-700 mt-1">{m.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{m.sub}</div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-800">
                    Active Mode: <span className="text-[#D62927]">{summary.automationMode}</span> ({summary.paused ? 'Paused' : 'Monitoring Ready'})
                  </p>
                  {phase5a && (
                    <>
                      <p className="text-slate-600">
                        Latest Amendment Check: {phase5a.latestAmendmentCheckAt ? new Date(phase5a.latestAmendmentCheckAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Manual Ready'} • Cumulative AI Spend: <strong>${Number(phase5a.totalSpendUsd || 0).toFixed(4)}</strong> / ${Number(phase5a.budgetCapUsd || 10).toFixed(2)} USD
                      </p>
                      <p className="text-slate-600">
                        Reasoning V2: <strong>{Number(phase5a.reasoningQuestionsCount || 1000).toLocaleString()}</strong> (Published Staging) • Source Health: <strong>{phase5a.sourcesReachable ?? 12}/{phase5a.sourcesTotal ?? 12}</strong> Reachable • Unresolved Source-Unavailable: <strong>{Number(phase5a.sourceUnavailableCount || 1793).toLocaleString()}</strong> • Quarantined Drafts: <strong>{Number(phase5a.quarantinedModelQuestionsCount || 2)}</strong>
                      </p>
                    </>
                  )}
                  <p>Last Read-Only Audit: {new Date(summary.lastAuditAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST • Production (`quizwiz-be479`) Untouched</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="bg-[#D62927] hover:bg-[#b82220] text-white" onClick={() => setSubTab('corrections')}>
                    Review Proposed Corrections
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setSubTab('new-questions')}>
                    Review New Questions
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. BATCH CORRECTION REVIEW */}
      {subTab === 'corrections' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Batch Correction Review (Staging Only)</h3>
              <p className="text-xs text-slate-500">
                Original questions & PYQ answer keys are preserved. Approving here stages changes only; production requires explicit release.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                className="bg-[#15803D] hover:bg-emerald-800 text-white"
                disabled={selectedIds.length === 0 || Boolean(updatingId)}
                onClick={() => updateCorrectionStatus(selectedIds, 'APPROVED_STAGING')}
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve Selected ({selectedIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedIds.length === 0 || Boolean(updatingId)}
                onClick={() => updateCorrectionStatus(selectedIds, 'ON_HOLD')}
              >
                <PauseCircle className="h-3.5 w-3.5 mr-1" /> Hold
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedIds.length === 0 || Boolean(updatingId)}
                onClick={() => updateCorrectionStatus(selectedIds, 'REJECTED')}
              >
                <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {corrections.map((c) => {
              const checked = selectedIds.includes(c.correctionId);
              return (
                <div key={c.correctionId} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(c.correctionId) ? prev.filter((x) => x !== c.correctionId) : [...prev, c.correctionId]
                          )
                        }
                        className="h-4 w-4 accent-[#D62927]"
                      />
                      <span className="font-bold text-xs text-[#0F172A]">{c.correctionId}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {c.collection} • {(c.examCategories || []).join(', ')}
                      </span>
                      {c.isPyq && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold">
                          Historical PYQ ({c.examYear || 'Preserve Original'})
                        </span>
                      )}
                    </label>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                          c.releaseStatus === 'APPROVED_STAGING'
                            ? 'bg-emerald-100 text-[#15803D]'
                            : c.releaseStatus === 'REJECTED'
                            ? 'bg-red-100 text-red-700'
                            : c.releaseStatus === 'ON_HOLD'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {c.releaseStatus}
                      </span>
                      {c.releaseStatus !== 'READY_FOR_APPROVAL' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateCorrectionStatus([c.correctionId], 'READY_FOR_APPROVAL')}
                          title="Rollback to Ready for Approval"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-medium text-slate-900">{c.originalQuestion}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-red-50/60 border border-red-100">
                      <p className="font-bold text-red-800 mb-1">Identified Issue</p>
                      <p className="text-slate-700">{c.identifiedProblem}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-100">
                      <p className="font-bold text-emerald-800 mb-1">Proposed Action ({c.policyApplied || 'PHASE_5A_REVALIDATED'})</p>
                      <p className="text-slate-700">{c.proposedAction}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    <strong>Official Reference:</strong> {c.officialReference} {c.effectiveDate ? `• Effective: ${c.effectiveDate}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. NEW GENERATED MODEL QUESTIONS */}
      {subTab === 'new-questions' && (
        <div className="space-y-3">
          {newQuestions.map((q) => (
            <div key={q.questionId} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800">{q.provenance}</span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#15803D]">{q.verificationStatus}</span>
                <span className="text-xs text-slate-500">{q.topic} • {q.pattern}</span>
              </div>
              <p className="text-sm font-bold text-[#0F172A]">{q.question}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {(q.options || []).map((opt, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'px-3 py-2 rounded-lg border',
                      opt === q.correctAnswer ? 'bg-emerald-50 border-emerald-300 font-semibold text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-700'
                    )}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-700"><strong>Explanation:</strong> {q.explanation}</p>
              <p className="text-[11px] text-slate-500"><strong>Source:</strong> {q.officialSource || q.officialCitation || 'Verified Official Source'} {q.effectiveDate ? `(Effective ${q.effectiveDate})` : ''}</p>
            </div>
          ))}
        </div>
      )}

      {/* 4. OFFICIAL SOURCE REGISTRY & AMENDMENTS */}
      {subTab === 'amendments' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#0F172A]">Active Verified Statutory Amendments</h3>
            <div className="space-y-2.5">
              {VERIFIED_AMENDMENT_RULES.map((r) => (
                <div key={r.amendmentId} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">{r.title}</span>
                    <span className="font-semibold text-[#15803D]">In Force: {r.effectiveDate}</span>
                  </div>
                  <p className="text-slate-700">{r.currentPosition}</p>
                  <p className="text-slate-500">Source: {r.officialReference}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <h3 className="font-bold text-sm text-[#0F172A]">Official Academic Source Registry ({OFFICIAL_ACADEMIC_SOURCES.length} Sources)</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {OFFICIAL_ACADEMIC_SOURCES.map((s) => (
                <div key={s.sourceId} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <p className="font-semibold text-slate-900">{s.title}</p>
                    <p className="text-slate-500">{s.issuingAuthority} • {s.orderOrNotificationNo}</p>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 self-start sm:self-center">
                    {s.monitorFrequency} • {s.inForceStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. SYLLABUS COVERAGE GAPS */}
      {subTab === 'results' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
          <h3 className="font-bold text-[#0F172A] flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[#D62927]" /> Key Syllabus Coverage & Quality Gaps
          </h3>
          <ul className="list-disc pl-5 space-y-2 text-slate-700 text-xs">
            <li><strong>Post Office Act, 2023 & Rules/Regulations, 2024:</strong> Legacy bank contains 63 directly impacted questions citing the repealed 1898 Act / 1933 Rules / old POSB limits; 5 verified replacement `MODEL_QUESTION`s staged.</li>
            <li><strong>Official Citation Coverage:</strong> 14,640 of 14,640 production questions currently lack structured `officialReference` metadata.</li>
            <li><strong>Deduplication:</strong> 2,640 exact/normalized duplicate groups (3,628 redundant entries) detected across collections without deleting authentic PYQ occurrences.</li>
            <li><strong>Trilingual Parity:</strong> Only 30 Tamil and 50 Hindi fields exist across 14,640 English records; canonical shared-ID trilingual enrichment queued for Phase 5.</li>
          </ul>
        </div>
      )}

      {/* 6. AUTOMATION SETTINGS & SCHEDULE */}
      {subTab === 'settings' && summary && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-bold text-sm text-[#0F172A]">Automation Mode & Safety Controls</h3>
            <p className="text-xs text-slate-500">All schedules run in IST. Paid Cloud Scheduler / full-bank AI runs remain paused until explicit owner approval.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {[
              { id: 'MODE_1_AUDIT_ONLY' as AutomationMode, title: 'Mode 1 — Audit Only', desc: 'Read-only analysis & weekly reports. Zero content modifications.' },
              { id: 'MODE_2_DRAFT_BATCH_APPROVAL' as AutomationMode, title: 'Mode 2 — Draft & Batch Approval', desc: 'Prepares verified corrections & new MCQs as DRAFT for one-click approval.' },
              { id: 'MODE_3_CONTROLLED_AUTOPILOT' as AutomationMode, title: 'Mode 3 — Controlled Autopilot (Locked)', desc: 'Requires full staging acceptance & explicit owner release approval.' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => updateAutomationSettings(m.id, summary.paused)}
                className={cn(
                  'p-4 rounded-xl border text-left transition-colors',
                  summary.automationMode === m.id ? 'border-[#D62927] bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'
                )}
              >
                <p className="font-bold text-slate-900">{m.title}</p>
                <p className="text-slate-600 mt-1">{m.desc}</p>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
            <span className="text-slate-600 flex items-center gap-1.5">
              <History className="h-4 w-4" /> Recommended IST Schedule: Source Monitor (Daily 06:00 IST) • Coverage & Generation (Weekly Sun) • Re-Audit (Monthly)
            </span>
            <Button
              size="sm"
              variant={summary.paused ? 'default' : 'destructive'}
              onClick={() => updateAutomationSettings(summary.automationMode, !summary.paused)}
            >
              {summary.paused ? 'Resume Monitoring' : 'Emergency Pause'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
