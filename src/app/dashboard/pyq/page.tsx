"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Archive, Search, ShieldCheck, ChevronRight, FileCheck, Loader2 } from 'lucide-react';
import { useDashboard } from '@/context/dashboard-context';
import { Button } from '@/components/ui/button';

/**
 * Previous-Year Question (PYQ) Centre (Section 28).
 * Strictly distinguishes Verified PYQs from Memory-based or Model questions.
 * Never presents generated practice MCQs as verified PYQs.
 */
function PYQContent() {
  const { userData, isLoading } = useDashboard();
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get('topic') || '';

  const [selectedExam, setSelectedExam] = useState<string>(userData?.examCategory || 'MTS');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedCircle, setSelectedCircle] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'verified_pyq' | 'memory_based'>('all');
  const [query, setQuery] = useState(initialTopic);

  const circles = ['All', 'Tamil Nadu', 'Karnataka', 'Kerala', 'Andhra Pradesh', 'Maharashtra', 'Delhi', 'UP'];
  const years = ['All', '2025', '2024', '2023', '2022', '2021'];

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Previous-Year Question Centre
        </h1>
        <p className="text-sm text-slate-600">
          Verified departmental question papers organised by examination, year, and postal circle.
        </p>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by topic (e.g. BODMAS, PO Guide, POSB)..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            aria-label="Filter by Examination"
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium"
          >
            <option value="MTS">MTS</option>
            <option value="POSTMAN">Postman / MG</option>
            <option value="PA">PA / SA</option>
            <option value="IP">Inspector Posts</option>
          </select>

          <select
            aria-label="Filter by Year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === 'All' ? 'All Years' : y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Postal Circle"
            value={selectedCircle}
            onChange={(e) => setSelectedCircle(e.target.value)}
            className="h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium"
          >
            {circles.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Circles' : `${c} Circle`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Source Type"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as any)}
            className="h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium"
          >
            <option value="all">All Sources</option>
            <option value="verified_pyq">Verified PYQ Only</option>
            <option value="memory_based">Memory-Based</option>
          </select>
        </div>
      </div>

      {/* Direct Integration with Existing Uploaded Previous-Year Mock Bank */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-[#FCE8E9] text-[#D62927] flex items-center justify-center shrink-0">
            <FileCheck className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">
                {selectedExam} Previous-Year Question Bank
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-[#15803D]">
                <ShieldCheck className="h-3 w-3" />
                Verified Bank
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Attempt timed previous-year papers uploaded by Anjalkaran Academy administrators.
            </p>
          </div>
        </div>
        <Button asChild className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold shrink-0">
          <Link href="/dashboard/mock-test/previous-year">
            Open PYQ Papers
            <ChevronRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </div>

      {/* Transparency Notice */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-600 flex items-start gap-3">
        <Archive className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#0F172A]">Academic Integrity Standard:</strong> Only papers verified against official Department of Posts question booklets and answer keys are labelled <em>Verified PYQ</em>. Generated practice questions are kept strictly separate in the Practice section.
        </p>
      </div>
    </div>
  );
}

export default function PYQPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-64 w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
        </div>
      }
    >
      <PYQContent />
    </React.Suspense>
  );
}
