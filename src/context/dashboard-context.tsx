"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
import {
  getDashboardData,
  hasUserSubmittedFeedback,
  getOnlineUsers as fetchOnlineUsers,
} from '@/lib/firestore';
import type {
  UserData,
  Category,
  Topic,
  VideoClass,
  StudyMaterial,
  WeeklyTest,
  DailyTest,
  Notification,
  SyllabusBlueprint,
} from '@/lib/types';
import { ADMIN_EMAILS } from '@/lib/constants';
import { doc, updateDoc, serverTimestamp, onSnapshot, collection, getDocs, query, where } from 'firebase/firestore';
import type { AcademyLesson } from '@/lib/types-v2';

export type SupportedLanguage = 'English' | 'Tamil' | 'Hindi';

interface DashboardContextType {
  user: User | null;
  userData: UserData | null;
  categories: Category[];
  topics: Topic[];
  videoClasses: VideoClass[];
  lessons: AcademyLesson[];
  studyMaterials: StudyMaterial[];
  weeklyTests: WeeklyTest[];
  dailyTests: DailyTest[];
  notifications: Notification[];
  syllabi: SyllabusBlueprint[];
  syllabusMCQs: any[];
  onlineUsers: any[];
  isLoading: boolean;
  isAdmin: boolean;
  setUserData: React.Dispatch<React.SetStateAction<UserData | null>>;
  hasGivenFeedback: boolean;
  refreshDashboardData: () => Promise<void>;
  preferredLanguage: SupportedLanguage;
  setPreferredLanguage: (lang: SupportedLanguage) => Promise<void>;
  switchExamCategory: (category: UserData['examCategory']) => Promise<void>;
  hideBottomNav: boolean;
  setHideBottomNav: React.Dispatch<React.SetStateAction<boolean>>;
  lowDataMode: boolean;
  setLowDataMode: (enabled: boolean) => void;
}

export const DashboardContext = createContext<DashboardContextType | null>(null);

export const useDashboard = () => {
  const context = useContext(DashboardContext);
  if (!context) throw new Error('useDashboard must be used within a DashboardProvider');
  return context;
};

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [rawCategories, setRawCategories] = useState<Category[]>([]);
  const [rawTopics, setRawTopics] = useState<Topic[]>([]);
  const [rawVideoClasses, setRawVideoClasses] = useState<VideoClass[]>([]);
  const [rawLessons, setRawLessons] = useState<AcademyLesson[]>([]);
  const [rawStudyMaterials, setRawStudyMaterials] = useState<StudyMaterial[]>([]);
  const [rawWeeklyTests, setRawWeeklyTests] = useState<WeeklyTest[]>([]);
  const [rawDailyTests, setRawDailyTests] = useState<DailyTest[]>([]);
  const [rawSyllabi, setRawSyllabi] = useState<SyllabusBlueprint[]>([]);
  const [rawSyllabusMCQs, setRawSyllabusMCQs] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasGivenFeedback, setHasGivenFeedback] = useState(false);
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [preferredLanguage, setPreferredLanguageState] = useState<SupportedLanguage>('English');
  const [lowDataMode, setLowDataModeState] = useState(false);

  // Hydrate client preferences from localStorage
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('anjalkaran_lang') as SupportedLanguage | null;
      if (savedLang && ['English', 'Tamil', 'Hindi'].includes(savedLang)) {
        setPreferredLanguageState(savedLang);
      }
      const savedLowData = localStorage.getItem('anjalkaran_low_data');
      if (savedLowData === 'true') {
        setLowDataModeState(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (userData?.preferredLanguage && ['English', 'Tamil', 'Hindi'].includes(userData.preferredLanguage)) {
      setPreferredLanguageState(userData.preferredLanguage);
    }
  }, [userData?.preferredLanguage]);

  const setLowDataMode = useCallback((enabled: boolean) => {
    setLowDataModeState(enabled);
    try {
      localStorage.setItem('anjalkaran_low_data', String(enabled));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setPreferredLanguage = useCallback(
    async (lang: SupportedLanguage) => {
      setPreferredLanguageState(lang);
      try {
        localStorage.setItem('anjalkaran_lang', lang);
      } catch {
        // Ignore storage errors
      }
      setUserData((prev) => (prev ? { ...prev, preferredLanguage: lang } : null));
      if (user?.uid) {
        try {
          const db = getFirebaseDb();
          if (db) {
            await updateDoc(doc(db, 'users', user.uid), { preferredLanguage: lang });
          }
        } catch (err) {
          console.error('Failed to persist preferredLanguage:', err);
        }
      }
    },
    [user?.uid]
  );

  const switchExamCategory = useCallback(
    async (category: UserData['examCategory']) => {
      if (!user?.uid) return;
      setUserData((prev) => (prev ? { ...prev, examCategory: category } : null));
      try {
        const db = getFirebaseDb();
        if (db) {
          await updateDoc(doc(db, 'users', user.uid), { examCategory: category });
        }
      } catch (err) {
        console.error('Failed to update examCategory:', err);
      }
    },
    [user?.uid]
  );

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      router.push('/auth/login');
      setIsLoading(false);
      return;
    }

    let unsubscribeUserSnapshot: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser && user?.uid === currentUser.uid && userData) {
        setIsLoading(false);
        return;
      }

      if (unsubscribeUserSnapshot) {
        unsubscribeUserSnapshot();
        unsubscribeUserSnapshot = null;
      }

      if (currentUser) {
        setUser(currentUser);
        try {
          const db = getFirebaseDb();
          const [data, feedbackStatus, lessonsSnap] = await Promise.all([
            getDashboardData(currentUser.uid),
            hasUserSubmittedFeedback(currentUser.uid),
            db
              ? getDocs(query(collection(db, 'lessons'), where('status', '==', 'PUBLISHED'))).catch(
                  () => null
                )
              : Promise.resolve(null),
          ]);

          if (!data.userData) {
            // Do NOT force signOut on transient offline/network failures — preserve session and provide safe fallback
            console.warn('Dashboard userData temporarily unavailable; keeping auth session active.');
            setUserData({
              uid: currentUser.uid,
              name: currentUser.displayName || 'Student',
              email: currentUser.email || '',
              examCategory: 'MTS',
              totalExamsTaken: 0,
              preferredLanguage: preferredLanguage,
            });
          } else {
            setUserData(data.userData);
          }

          setRawCategories(data.categories || []);
          setRawTopics(data.topics || []);
          setRawVideoClasses(data.videoClasses || []);
          setRawLessons(
            lessonsSnap
              ? lessonsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as AcademyLesson))
              : []
          );
          setRawStudyMaterials(data.studyMaterials || []);
          setRawWeeklyTests(data.weeklyTests || []);
          setRawDailyTests(data.dailyTests || []);
          setRawSyllabi(data.syllabi || []);
          setRawSyllabusMCQs(data.syllabusMCQs || []);
          setNotifications(data.notifications || []);
          setHasGivenFeedback(feedbackStatus);

          if (db) {
            unsubscribeUserSnapshot = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
              if (snapshot.exists()) {
                const updatedData = snapshot.data();
                setUserData((prev) => {
                  if (!prev) {
                    return { uid: currentUser.uid, ...updatedData } as UserData;
                  }
                  if (
                    prev.isPro !== updatedData.isPro ||
                    prev.examCategory !== updatedData.examCategory ||
                    prev.subscribedCategory !== updatedData.subscribedCategory ||
                    JSON.stringify(prev.proValidUntil) !== JSON.stringify(updatedData.proValidUntil) ||
                    prev.name !== updatedData.name ||
                    prev.email !== updatedData.email ||
                    prev.preferredLanguage !== updatedData.preferredLanguage
                  ) {
                    return { ...prev, ...updatedData } as UserData;
                  }
                  return prev;
                });
              }
            });
          }
        } catch (error) {
          console.error('Dashboard context init error:', error);
        } finally {
          setIsLoading(false);
        }
      } else {
        setUser(null);
        setUserData(null);
        if (!pathname.startsWith('/auth') && pathname !== '/') {
          router.push('/auth/login');
        }
        setIsLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserSnapshot) {
        unsubscribeUserSnapshot();
      }
    };
  }, [router]);

  useEffect(() => {
    if (user?.uid) {
      const heartbeat = async () => {
        try {
          const db = getFirebaseDb();
          if (db) await updateDoc(doc(db, 'users', user.uid), { lastSeen: serverTimestamp() });
        } catch {
          // Ignore heartbeat failures
        }
      };
      heartbeat();
      const id = setInterval(heartbeat, 600000);
      return () => clearInterval(id);
    }
  }, [user?.uid]);

  const isAdmin = useMemo(
    () => Boolean(userData?.email && ADMIN_EMAILS.includes(userData.email)),
    [userData?.email]
  );

  useEffect(() => {
    if (isAdmin) {
      const fetchOnline = async () => {
        try {
          const users = await fetchOnlineUsers();
          setOnlineUsers(users);
        } catch {
          // Ignore online fetch errors
        }
      };
      fetchOnline();
      const id = setInterval(fetchOnline, 300000);
      return () => clearInterval(id);
    }
  }, [isAdmin]);

  const refreshDashboardData = useCallback(async () => {
    if (!user) return;
    try {
      const [data, feedbackStatus] = await Promise.all([
        getDashboardData(user.uid),
        hasUserSubmittedFeedback(user.uid),
      ]);

      if (data.userData) {
        setUserData(data.userData);
        setRawCategories(data.categories || []);
        setRawTopics(data.topics || []);
        setRawVideoClasses(data.videoClasses || []);
        setRawStudyMaterials(data.studyMaterials || []);
        setRawWeeklyTests(data.weeklyTests || []);
        setRawDailyTests(data.dailyTests || []);
        setRawSyllabi(data.syllabi || []);
        setRawSyllabusMCQs(data.syllabusMCQs || []);
        setNotifications(data.notifications || []);
        setHasGivenFeedback(feedbackStatus);
      }
    } catch (e) {
      console.error('Manual refresh error:', e);
    }
  }, [user]);

  const filteredContent = useMemo(() => {
    if (!userData) {
      return {
        categories: [],
        topics: [],
        videoClasses: [],
        lessons: [],
        studyMaterials: [],
        syllabusMCQs: [],
        weeklyTests: [],
        dailyTests: [],
        syllabi: [],
      };
    }

    const userCat = userData.examCategory;

    const filterFn = (item: any) => {
      if (isAdmin) return true;
      const itemCats = item.examCategories || [];
      if (userCat === 'IP' || userCat === 'GROUP B') {
        return itemCats.includes('IP') || itemCats.includes('GROUP B');
      }
      return itemCats.includes(userCat);
    };

    return {
      categories: rawCategories.filter(filterFn),
      topics: rawTopics.filter(filterFn),
      videoClasses: rawVideoClasses.filter(filterFn),
      lessons: rawLessons.filter(filterFn),
      weeklyTests: rawWeeklyTests,
      dailyTests: rawDailyTests,
      syllabusMCQs: rawSyllabusMCQs,
      studyMaterials: rawStudyMaterials,
      syllabi: rawSyllabi,
    };
  }, [
    userData,
    isAdmin,
    rawCategories,
    rawTopics,
    rawVideoClasses,
    rawLessons,
    rawStudyMaterials,
    rawWeeklyTests,
    rawDailyTests,
    rawSyllabi,
    rawSyllabusMCQs,
  ]);

  const contextValue = useMemo(
    () => ({
      user,
      userData,
      ...filteredContent,
      notifications,
      onlineUsers,
      isLoading,
      isAdmin,
      setUserData,
      hasGivenFeedback,
      refreshDashboardData,
      preferredLanguage,
      setPreferredLanguage,
      switchExamCategory,
      hideBottomNav,
      setHideBottomNav,
      lowDataMode,
      setLowDataMode,
    }),
    [
      user,
      userData,
      filteredContent,
      notifications,
      onlineUsers,
      isLoading,
      isAdmin,
      hasGivenFeedback,
      refreshDashboardData,
      preferredLanguage,
      setPreferredLanguage,
      switchExamCategory,
      hideBottomNav,
      lowDataMode,
      setLowDataMode,
    ]
  );

  return <DashboardContext.Provider value={contextValue}>{children}</DashboardContext.Provider>;
}
