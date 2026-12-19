"use client";

import React from 'react';
import Link from 'next/link';
import { SyllabusExplorer } from '@/components/dashboard/syllabus-explorer';
import { useDashboard } from '@/context/dashboard-context';
import { t } from '@/lib/i18n/translations';
import { Loader2, Video, FileText, Archive, Scale, Bookmark } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

const LEARN_SUBLINKS = [
  { label: 'Video Classes', href: '/dashboard/video-classes', icon: Video },
  { label: 'Study Materials', href: '/dashboard/study-material', icon: FileText },
  { label: 'PYQs', href: '/dashboard/pyq', icon: Archive },
  { label: 'Amendments', href: '/dashboard/amendments', icon: Scale },
  { label: 'Bookmarks', href: '/dashboard/bookmarks', icon: Bookmark },
];

function SyllabusContent() {
  const { userData, isAdmin, preferredLanguage } = useDashboard();
  const searchParams = useSearchParams();
  const queryCategory = searchParams.get('category');
  let examCategory = queryCategory || userData?.examCategory || 'MTS';

  const subCat = userData?.examCategory || 'MTS';
  const isProfessionalGroup = subCat === 'IP' || subCat === 'GROUP B';
  const isGeneralGroup = subCat === 'MTS' || subCat === 'POSTMAN' || subCat === 'PA';

  const isTargetProfessional = examCategory === 'IP' || examCategory === 'GROUP B';
  const isTargetGeneral = examCategory === 'MTS' || examCategory === 'POSTMAN' || examCategory === 'PA';

  const isAllowed =
    isAdmin ||
    (isProfessionalGroup && isTargetProfessional) ||
    (isGeneralGroup && isTargetGeneral);

  if (!isAllowed) {
    examCategory = subCat;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{t(preferredLanguage, 'learn.title')}</h1>
      </div>

      {/* Compact Horizontal Learn Module Shortcuts */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 custom-scrollbar">
        {LEARN_SUBLINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:border-[#D62927]/40 hover:text-[#D62927] whitespace-nowrap shrink-0"
            >
              <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <SyllabusExplorer examCategory={examCategory} isAdmin={isAdmin} />
    </div>
  );
}

export default function SyllabusPage() {
  const { isLoading } = useDashboard();

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
      </div>
    );
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex h-64 w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
        </div>
      }
    >
      <SyllabusContent />
    </React.Suspense>
  );
}
