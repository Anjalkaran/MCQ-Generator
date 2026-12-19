"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Loader2 } from 'lucide-react';
import { normalizeDate } from '@/lib/utils';
import { AdminNotifications } from '@/components/dashboard/admin-notifications';
import { DashboardProvider, useDashboard } from '@/context/dashboard-context';
import { AppSidebar } from '@/components/dashboard/app-sidebar';
import { MobileBottomNav } from '@/components/dashboard/mobile-bottom-nav';
import { CourseSwitcher, LanguageSwitcher } from '@/components/dashboard/header-controls';
import { NewContentPopup } from '@/components/dashboard/layout-modals';
import { GovernmentDisclaimer } from '@/components/government-disclaimer';
import { Logo } from '@/components/logo';
import type { VideoClass, StudyMaterial } from '@/lib/types';
import { doc, updateDoc } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';

export { useDashboard } from '@/context/dashboard-context';

function DashboardContent({ children }: { children: React.ReactNode }) {
  const {
    userData,
    user,
    isLoading,
    isAdmin,
    videoClasses,
    studyMaterials,
    syllabusMCQs,
    topics,
    notifications,
    setUserData,
  } = useDashboard();
  const [showNewContentPopup, setShowNewContentPopup] = useState(false);
  const [newContent, setNewContent] = useState<{
    videos: VideoClass[];
    materials: StudyMaterial[];
    mcqs: any[];
  }>({ videos: [], materials: [], mcqs: [] });

  useEffect(() => {
    if (!isLoading && userData && user) {
      let lastSeenDate = new Date(0);
      if (userData.lastSeenUpdateTimestamp) {
        const parsed = normalizeDate(userData.lastSeenUpdateTimestamp);
        if (parsed) lastSeenDate = parsed;
      } else {
        try {
          const lastSeen = localStorage.getItem('lastSeenUpdateTimestamp');
          if (lastSeen) lastSeenDate = new Date(parseInt(lastSeen, 10));
        } catch {
          // Ignore storage error
        }
      }

      const videos = videoClasses || [];
      const materials = studyMaterials || [];
      const mcqs = syllabusMCQs || [];

      const mostRecent = [...videos, ...materials, ...mcqs].reduce((latest, item) => {
        if (!item || !item.uploadedAt) return latest;
        const d = normalizeDate(item.uploadedAt);
        return d && d > latest ? d : latest;
      }, new Date(0));

      if (mostRecent > lastSeenDate) {
        const nv = videos.filter((v) => {
          const d = normalizeDate(v.uploadedAt);
          return d && d > lastSeenDate;
        });
        const nm = materials.filter((m) => {
          const d = normalizeDate(m.uploadedAt);
          return d && d > lastSeenDate;
        });
        const nmcq = mcqs.filter((m) => {
          const d = normalizeDate(m.uploadedAt);
          return d && d > lastSeenDate;
        });
        if (nv.length > 0 || nm.length > 0 || nmcq.length > 0) {
          setNewContent({ videos: nv, materials: nm, mcqs: nmcq });
          setShowNewContentPopup(true);
        }
      }
    }
  }, [isLoading, userData, user, videoClasses, studyMaterials, syllabusMCQs]);

  if (isLoading) {
    return (
      <div className="flex h-svh w-full items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
          <p className="text-slate-600 text-base font-medium">Loading Anjalkaran Academy...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-svh flex-col md:flex-row bg-[#F8FAFC]">
      <SidebarProvider>
        <div className="hidden md:block relative z-20">
          <AppSidebar />
        </div>

        <main className="flex-1 flex flex-col min-w-0 min-h-svh bg-[#F8FAFC]">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 md:px-6 pt-safe">
            <div className="flex items-center gap-2 min-w-0">
              <SidebarTrigger className="hidden md:inline-flex min-h-[40px] min-w-[40px]" />
              <Link href="/dashboard" className="md:hidden flex items-center" aria-label="Anjalkaran Academy Home">
                <Logo height={30} width={112} />
              </Link>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageSwitcher />
              <CourseSwitcher />
              {isAdmin && <AdminNotifications initialNotifications={notifications} />}
            </div>
          </header>

          <div className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-6 py-4 md:py-6 pb-24 md:pb-10">
            {showNewContentPopup && (
              <NewContentPopup
                newContent={newContent}
                onClose={() => {
                  setShowNewContentPopup(false);
                  const now = new Date();
                  try {
                    localStorage.setItem('lastSeenUpdateTimestamp', String(now.getTime()));
                  } catch {
                    // Ignore
                  }
                  setUserData((p) => (p ? { ...p, lastSeenUpdateTimestamp: now } : null));
                  if (user) {
                    const db = getFirebaseDb();
                    if (db) {
                      updateDoc(doc(db, 'users', user.uid), {
                        lastSeenUpdateTimestamp: now,
                      }).catch((err) => {
                        console.error('Failed to persist lastSeenUpdateTimestamp:', err);
                      });
                    }
                  }
                }}
                topics={topics}
              />
            )}

            {children}

            <div className="mt-10 pt-6 border-t border-slate-200/80">
              <GovernmentDisclaimer />
            </div>
          </div>

          <MobileBottomNav />
        </main>
      </SidebarProvider>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardProvider>
      <DashboardContent>{children}</DashboardContent>
    </DashboardProvider>
  );
}
