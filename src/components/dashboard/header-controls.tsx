"use client";

import React from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { useDashboard, type SupportedLanguage } from '@/context/dashboard-context';
import type { UserData } from '@/lib/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

const COURSE_OPTIONS: { id: UserData['examCategory']; label: string; group: 'general' | 'elite' }[] = [
  { id: 'MTS', label: 'MTS', group: 'general' },
  { id: 'POSTMAN', label: 'Postman / MG', group: 'general' },
  { id: 'PA', label: 'PA / SA', group: 'general' },
  { id: 'IP', label: 'Inspector Posts', group: 'elite' },
  { id: 'GROUP B', label: 'PS Group B', group: 'elite' },
];

const LANGUAGES: { value: SupportedLanguage; short: string; native: string }[] = [
  { value: 'English', short: 'EN', native: 'English' },
  { value: 'Tamil', short: 'தமிழ்', native: 'தமிழ் (Tamil)' },
  { value: 'Hindi', short: 'हिन्दी', native: 'हिन्दी (Hindi)' },
];

export function CourseSwitcher() {
  const { userData, isAdmin, switchExamCategory } = useDashboard();
  const { toast } = useToast();

  if (!userData) return null;

  const currentCat = userData.examCategory || 'MTS';
  const isElite = currentCat === 'IP' || currentCat === 'GROUP B';

  const allowedCourses = COURSE_OPTIONS.filter((c) => {
    if (isAdmin) return true;
    return isElite ? c.group === 'elite' : c.group === 'general';
  });

  const currentLabel =
    COURSE_OPTIONS.find((c) => c.id === currentCat)?.label || currentCat;

  const handleSelect = async (cat: UserData['examCategory']) => {
    if (cat === currentCat) return;
    await switchExamCategory(cat);
    toast({
      title: `Switched to ${cat}`,
      description: `Showing syllabus, lessons, and tests for ${cat}.`,
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Change selected examination"
          className="h-10 min-w-[48px] px-3 rounded-lg border-slate-200 bg-white text-[#0F172A] font-semibold text-sm hover:bg-slate-50 gap-1.5"
        >
          <span className="truncate max-w-[110px]">{currentLabel}</span>
          <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs text-slate-500 font-semibold">
          Selected Examination
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {allowedCourses.map((course) => (
          <DropdownMenuItem
            key={course.id}
            onClick={() => handleSelect(course.id)}
            className="min-h-[44px] flex items-center justify-between cursor-pointer"
          >
            <span className={course.id === currentCat ? 'font-bold text-[#D62927]' : 'font-medium'}>
              {course.label}
            </span>
            {course.id === currentCat && (
              <span className="text-[11px] font-semibold text-[#D62927] bg-[#FCE8E9] px-2 py-0.5 rounded">
                Selected
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LanguageSwitcher() {
  const { preferredLanguage, setPreferredLanguage } = useDashboard();
  const current = LANGUAGES.find((l) => l.value === preferredLanguage) || LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Select learning language"
          className="h-10 min-w-[48px] px-2.5 rounded-lg text-slate-700 hover:bg-slate-100 gap-1.5 font-medium text-sm"
        >
          <Globe className="h-4 w-4 text-slate-500 shrink-0" />
          <span>{current.short}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs text-slate-500 font-semibold">
          Learning Language
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LANGUAGES.map((lang) => (
          <DropdownMenuItem
            key={lang.value}
            onClick={() => setPreferredLanguage(lang.value)}
            className="min-h-[44px] flex items-center justify-between cursor-pointer"
          >
            <span className={lang.value === preferredLanguage ? 'font-bold text-[#D62927]' : ''}>
              {lang.native}
            </span>
            {lang.value === preferredLanguage && (
              <span className="h-2 w-2 rounded-full bg-[#D62927]" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
