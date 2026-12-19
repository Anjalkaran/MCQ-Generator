"use client";

import React, { useState } from 'react';
import { Scale, ArrowRight, FileText, ShieldCheck, Search } from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';
import type { AmendmentRecord } from '@/lib/types-v2';
import { cn, formatReadableDate } from '@/lib/utils';

/**
 * Latest Amendment Centre (Section 29).
 * Presents verified official postal amendments with Old Rule vs New Rule comparison.
 * Admins can add/approve additional amendments from Admin Panel 2.0 (stored in `amendments` collection).
 */
const VERIFIED_REFERENCE_AMENDMENTS: AmendmentRecord[] = [
  {
    id: 'amd-post-office-act-2023',
    title: 'The Post Office Act, 2023 (Replacing Indian Post Office Act, 1898)',
    department: 'Department of Posts, Ministry of Communications',
    orderNumber: 'Act No. 43 of 2023',
    orderDate: '2023-12-24',
    effectiveDate: '2024-06-18',
    officialSource: 'Gazette of India / India Post (S.O. 2352(E))',
    previousProvision: 'Governed by the Indian Post Office Act, 1898 (exclusive privilege over letters).',
    revisedProvision:
      'Enacted as The Post Office Act, 2023 effective 18.06.2024; modernises delivery framework, digital addressing, and citizen-centric services.',
    simpleExplanation:
      'Important for all departmental exams: remember both the enactment year (2023) and effective commencement date (18 June 2024), while knowing historical references to the 1898 Act.',
    examRelevance: 'High',
    applicableExams: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    relatedTopics: ['Organization of the Department', 'Post Office Guide Part I'],
    approvalStatus: 'approved',
    updatedAt: '2026-01-15',
  },
];

export default function AmendmentsPage() {
  const { userData } = useDashboard();
  const [filter, setFilter] = useState<'all' | 'High'>('all');
  const [query, setQuery] = useState('');

  const examCat = userData?.examCategory || 'MTS';

  const visible = VERIFIED_REFERENCE_AMENDMENTS.filter((a) => {
    if (filter === 'High' && a.examRelevance !== 'High') return false;
    if (
      query.trim() &&
      !`${a.title} ${a.orderNumber} ${a.previousProvision} ${a.revisedProvision}`
        .toLowerCase()
        .includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Latest Amendment Centre
        </h1>
        <p className="text-sm text-slate-600">
          Verified official Department of Posts rule changes with clear Old Rule vs New Rule summaries for{' '}
          <span className="font-semibold text-[#0F172A]">{examCat}</span>.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={cn(
            'min-h-[40px] px-3.5 rounded-lg text-sm font-semibold border',
            filter === 'all'
              ? 'bg-[#0F172A] text-white border-[#0F172A]'
              : 'bg-white text-slate-700 border-slate-200'
          )}
        >
          Latest Changes
        </button>
        <button
          type="button"
          onClick={() => setFilter('High')}
          className={cn(
            'min-h-[40px] px-3.5 rounded-lg text-sm font-semibold border',
            filter === 'High'
              ? 'bg-[#D62927] text-white border-[#D62927]'
              : 'bg-white text-slate-700 border-slate-200'
          )}
        >
          Important for Examination
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search amendments by rule, act, or order number..."
          className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div className="space-y-4">
        {visible.map((amd) => (
          <article
            key={amd.id}
            className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-[#FCE8E9] text-[#D62927]">
                    {amd.examRelevance} Exam Relevance
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified Source
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] leading-snug">{amd.title}</h2>
                <p className="text-xs text-slate-500">
                  {amd.orderNumber} • Effective: {formatReadableDate(amd.effectiveDate)} • Source: {amd.officialSource}
                </p>
              </div>
            </div>

            {/* Old Rule vs New Rule Comparison */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Previous Provision (Old Rule)
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">{amd.previousProvision}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[#15803D] flex items-center gap-1">
                  <ArrowRight className="h-3.5 w-3.5" />
                  Revised Provision (New Rule)
                </p>
                <p className="text-sm text-[#0F172A] font-medium leading-relaxed">
                  {amd.revisedProvision}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-100 space-y-1">
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#D62927]" />
                Simple Exam Explanation
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">{amd.simpleExplanation}</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
              <span className="font-semibold">Applicable Exams:</span>
              {amd.applicableExams.map((ex) => (
                <span key={ex} className="px-2 py-0.5 rounded bg-slate-100 font-semibold">
                  {ex}
                </span>
              ))}
            </div>
          </article>
        ))}

        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
          <Scale className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
          <p>
            Additional postal orders and SB/PLI/Mails rate revisions are published here only after academic review against official Directorate circulars.
          </p>
        </div>
      </div>
    </div>
  );
}
