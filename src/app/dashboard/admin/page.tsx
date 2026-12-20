"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDashboard } from '@/context/dashboard-context';
import { UserManagement } from '@/components/admin/user-management';
import { TopicManagement } from '@/components/admin/topic-management';
import { StudyMaterialManagement } from '@/components/admin/study-material-management';
import { QuestionBankManagement } from '@/components/admin/question-bank-management';
import { TopicMCQManagement } from '@/components/admin/topic-mcq-management';
import { LiveTestManagement } from '@/components/admin/live-test-management';
import { WeeklyTestManagement } from '@/components/admin/weekly-test-management';
import { DailyTestManagement } from '@/components/admin/daily-test-management';
import { ReportsManagement } from '@/components/admin/reports-management';
import { ReasoningBankManagement } from '@/components/admin/reasoning-bank-management';
import { FeedbackManagement } from '@/components/admin/feedback-management';
import { VideoClassManagement } from '@/components/admin/video-class-management';
import { SubscriptionManagement } from '@/components/admin/subscription-management';
import { DownloadHistoryManagement } from '@/components/admin/download-history-management';
import { SyllabusManagement } from '@/components/admin/syllabus-management';
import { SyllabusPointManagement } from '@/components/admin/syllabus-point-management';
import { McqAuditPanel } from '@/components/admin/mcq-audit-panel';
import { AdminOverview, type LessonSummaryItem } from '@/components/admin/admin-overview';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Users, ExternalLink, HardDrive, Settings, ShieldCheck, ArrowLeft } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import {
  getAllUsers,
  getQnAUsage,
  getLiveTests,
  getReasoningQuestions,
  getAllFeedback,
  getStudyMaterials,
  getCategories,
  getTopics,
  getTopicMCQs,
  getQuestionBankDocuments,
  getVideoClasses,
  getWeeklyTests,
  getDailyTests,
  getSyllabi,
  getSyllabusMCQs,
  getSyllabusMaterials,
} from '@/lib/firestore';
import type {
  UserData,
  QnAUsage,
  LiveTest,
  WeeklyTest,
  DailyTest,
  ReasoningQuestion,
  Feedback,
  StudyMaterial,
  Category,
  Topic,
  TopicMCQ,
  BankedQuestion,
  VideoClass,
  SyllabusBlueprint,
} from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { ADMIN_EMAILS } from '@/lib/constants';
import { useSearchParams } from 'next/navigation';

function QuestionReportsTab({ qnaUsage }: { qnaUsage: QnAUsage[] }) {
  const uniqueUsers = useMemo(() => new Set(qnaUsage.map((item) => item.userId)).size, [qnaUsage]);
  return (
    <Card className="border-slate-200">
      <CardHeader>
        <CardTitle>Question & Doubt Reports</CardTitle>
        <CardDescription>Real usage metrics from Ask Your Doubt and question reports.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-800">Unique Students Using Ask Your Doubt</p>
            <p className="text-xs text-slate-500">Live count from Firestore `qnaUsage` records.</p>
          </div>
          <div className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Users className="h-5 w-5 text-slate-400" /> {uniqueUsers}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const SECTION_META: Record<string, { label: string; group: string; subtitle: string }> = {
  overview: { label: 'Admin Dashboard', group: 'Home', subtitle: 'Manage your Academy from one place.' },
  users: { label: 'Student Management', group: 'Students', subtitle: 'View and manage registered students.' },
  subscriptions: { label: 'Subscriptions & Payments', group: 'Payments', subtitle: 'Manage subscription plans and payment transactions.' },
  'video-classes': { label: 'Video Classes', group: 'Learning Content', subtitle: 'Upload, preview, and publish trilingual video classes.' },
  'study-material': { label: 'Study Materials', group: 'Learning Content', subtitle: 'Upload and manage protected PDF study materials.' },
  'syllabus-topics': { label: 'Syllabus & Topics', group: 'Learning Content', subtitle: 'Manage Topics & Chapters, Syllabus Management, and Syllabus-wise Tests.' },
  topics: { label: 'Topics & Chapters', group: 'Learning Content', subtitle: 'Manage subjects, topics, and chapters.' },
  'syllabus-points': { label: 'Syllabus Management', group: 'Learning Content', subtitle: 'Manage syllabus point materials and MCQs.' },
  syllabi: { label: 'Syllabus-wise Tests', group: 'Assessments', subtitle: 'Configure syllabus-wise test blueprints.' },
  'question-hub': { label: 'Question Bank', group: 'Assessments', subtitle: 'Manage Topic MCQ Bank and Custom Question Bank in one place.' },
  'topic-mcq': { label: 'Question Bank', group: 'Assessments', subtitle: 'Manage topic-wise MCQ questions.' },
  'question-bank': { label: 'Custom Question Bank', group: 'Assessments', subtitle: 'Manage custom question bank documents.' },
  'test-series': { label: 'Test Series', group: 'Assessments', subtitle: 'Manage Syllabus-wise Tests, Weekly Tests, Mock Tests, and Daily Practice.' },
  'weekly-tests': { label: 'Weekly Tests', group: 'Assessments', subtitle: 'Create and schedule weekly tests.' },
  'daily-tests': { label: 'Daily Practice', group: 'Assessments', subtitle: 'Create and manage daily practice tests.' },
  'scheduled-tests': { label: 'Mock & Scheduled Tests', group: 'Assessments', subtitle: 'Schedule and manage live mock examinations.' },
  'reasoning-bank': { label: 'Reasoning', group: 'Assessments', subtitle: 'Manage reasoning questions and modules.' },
  reports: { label: 'Student Performance', group: 'Reports', subtitle: 'Track student progress and performance reports.' },
  leaderboard: { label: 'Leaderboards', group: 'Reports', subtitle: 'View competition leaderboards.' },
  feedback: { label: 'Student Feedback', group: 'Reports', subtitle: 'Review feedback submitted by students.' },
  analytics: { label: 'Question Reports', group: 'Reports', subtitle: 'Review doubt usage and question reports.' },
  downloads: { label: 'Download History', group: 'Settings', subtitle: 'Review student material access history.' },
  'settings-storage': { label: 'Storage Management', group: 'Settings', subtitle: 'Private Cloudflare R2 storage usage and download history.' },
  'settings-system': { label: 'System Settings', group: 'Settings', subtitle: 'Environment isolation and platform configuration.' },
  'settings-access': { label: 'Admin Access', group: 'Settings', subtitle: 'Authorized Academy administrator accounts.' },
};

function AdminContent(props: any) {
  const {
    activeSection,
    setActiveSection,
    openFormMode,
    setOpenFormMode,
    fetchAdminData,
    users,
    lessons,
    categories,
    topics,
    studyMaterials,
    videoClasses,
    topicMCQs,
    bankedQuestions,
    reasoningQuestions,
    scheduledTests,
    weeklyTests,
    dailyTests,
    feedback,
    qnaUsage,
    syllabusMCQs,
    syllabusMaterials,
  } = props;

  const searchParams = useSearchParams();
  const initialSection = searchParams.get('section');

  useEffect(() => {
    if (initialSection && SECTION_META[initialSection]) {
      setActiveSection(initialSection);
    }
  }, [initialSection, setActiveSection]);

  const handleNavigate = (section: string, options?: { openForm?: boolean }) => {
    setOpenFormMode(Boolean(options?.openForm));
    setActiveSection(section);
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <AdminOverview
            users={users}
            lessons={lessons}
            materials={studyMaterials}
            feedback={feedback}
            onNavigate={handleNavigate}
          />
        );
      case 'users':
        return <UserManagement initialUsers={users} />;
      case 'subscriptions':
        return <SubscriptionManagement />;
      case 'video-classes':
        return (
          <VideoClassManagement
            initialVideos={videoClasses}
            initialTab={openFormMode ? 'wizard' : 'library'}
          />
        );
      case 'study-material':
        return (
          <StudyMaterialManagement
            initialTopics={topics}
            initialMaterials={studyMaterials}
            initialCategories={categories}
            initialView={openFormMode ? 'form' : 'library'}
          />
        );
      case 'syllabus-topics':
        return (
          <Tabs defaultValue="topics" className="space-y-4">
            <TabsList className="bg-slate-100 p-1 rounded-xl">
              <TabsTrigger value="topics">Topics & Chapters</TabsTrigger>
              <TabsTrigger value="syllabus-points">Syllabus Management</TabsTrigger>
              <TabsTrigger value="syllabi">Syllabus-wise Tests</TabsTrigger>
            </TabsList>
            <TabsContent value="topics">
              <TopicManagement initialCategories={categories} initialTopics={topics} initialTopicMCQs={topicMCQs} />
            </TabsContent>
            <TabsContent value="syllabus-points">
              <SyllabusPointManagement initialMCQs={syllabusMCQs} initialMaterials={syllabusMaterials} />
            </TabsContent>
            <TabsContent value="syllabi">
              <SyllabusManagement />
            </TabsContent>
          </Tabs>
        );
      case 'topics':
        return <TopicManagement initialCategories={categories} initialTopics={topics} initialTopicMCQs={topicMCQs} />;
      case 'syllabus-points':
        return <SyllabusPointManagement initialMCQs={syllabusMCQs} initialMaterials={syllabusMaterials} />;
      case 'syllabi':
        return <SyllabusManagement />;
      case 'question-hub':
        return (
          <Tabs defaultValue="mcq" className="space-y-4">
            <TabsList className="bg-slate-100 p-1 rounded-xl flex-wrap h-auto">
              <TabsTrigger value="mcq">Topic MCQ Bank</TabsTrigger>
              <TabsTrigger value="custom">Custom Question Bank</TabsTrigger>
              <TabsTrigger value="reasoning">Reasoning</TabsTrigger>
              <TabsTrigger value="ai-audit">AI Audit &amp; Updates</TabsTrigger>
            </TabsList>
            <TabsContent value="mcq">
              <TopicMCQManagement initialTopics={topics} initialTopicMCQs={topicMCQs} onUpdate={fetchAdminData} />
            </TabsContent>
            <TabsContent value="custom">
              <QuestionBankManagement initialBankedQuestions={bankedQuestions} />
            </TabsContent>
            <TabsContent value="reasoning">
              <ReasoningBankManagement initialQuestions={reasoningQuestions} />
            </TabsContent>
            <TabsContent value="ai-audit">
              <McqAuditPanel />
            </TabsContent>
          </Tabs>
        );
      case 'topic-mcq':
        return <TopicMCQManagement initialTopics={topics} initialTopicMCQs={topicMCQs} onUpdate={fetchAdminData} />;
      case 'question-bank':
        return <QuestionBankManagement initialBankedQuestions={bankedQuestions} />;
      case 'test-series':
        return (
          <Tabs defaultValue="weekly" className="space-y-4">
            <TabsList className="bg-slate-100 p-1 rounded-xl flex-wrap h-auto">
              <TabsTrigger value="weekly">Weekly Tests</TabsTrigger>
              <TabsTrigger value="mock">Mock & Scheduled Tests</TabsTrigger>
              <TabsTrigger value="syllabus">Syllabus-wise Tests</TabsTrigger>
              <TabsTrigger value="daily">Daily Practice</TabsTrigger>
            </TabsList>
            <TabsContent value="weekly">
              <WeeklyTestManagement initialWeeklyTests={weeklyTests} initialBankedQuestions={bankedQuestions} />
            </TabsContent>
            <TabsContent value="mock">
              <LiveTestManagement initialLiveTestBank={bankedQuestions} initialLiveTests={scheduledTests} />
            </TabsContent>
            <TabsContent value="syllabus">
              <SyllabusManagement />
            </TabsContent>
            <TabsContent value="daily">
              <DailyTestManagement initialDailyTests={dailyTests} initialBankedQuestions={bankedQuestions} />
            </TabsContent>
          </Tabs>
        );
      case 'weekly-tests':
        return <WeeklyTestManagement initialWeeklyTests={weeklyTests} initialBankedQuestions={bankedQuestions} />;
      case 'daily-tests':
        return <DailyTestManagement initialDailyTests={dailyTests} initialBankedQuestions={bankedQuestions} />;
      case 'scheduled-tests':
        return <LiveTestManagement initialLiveTestBank={bankedQuestions} initialLiveTests={scheduledTests} />;
      case 'reasoning-bank':
        return <ReasoningBankManagement initialQuestions={reasoningQuestions} />;
      case 'reports':
        return <ReportsManagement allUsers={users} allTopics={topics} />;
      case 'leaderboard':
        return (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-[#0F172A]">Leaderboards</h2>
              <a href="/dashboard/leaderboard" target="_blank" className="text-[#D62927] hover:underline flex items-center gap-1 text-sm font-medium">
                Open Full Page <ExternalLink className="h-4 w-4" />
              </a>
            </div>
            <div className="border border-slate-200 rounded-xl h-[700px] w-full overflow-hidden bg-white relative">
              <iframe src="/dashboard/leaderboard" className="absolute inset-0 w-full h-full border-none" title="Leaderboard Preview" />
            </div>
          </div>
        );
      case 'feedback':
        return <FeedbackManagement initialFeedback={feedback} />;
      case 'analytics':
        return <QuestionReportsTab qnaUsage={qnaUsage} />;
      case 'downloads':
        return <DownloadHistoryManagement />;
      case 'settings-storage':
        return (
          <div className="space-y-4">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <HardDrive className="h-5 w-5 text-[#D62927]" /> Private Cloudflare R2 Storage
                </CardTitle>
                <CardDescription>
                  Videos and protected PDFs are stored privately with short-lived signed URLs (600s TTL) and zero egress fees.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Video Lessons</p>
                  <p className="text-xl font-bold text-[#0F172A] mt-0.5">{lessons.length}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Study Materials</p>
                  <p className="text-xl font-bold text-[#0F172A] mt-0.5">{studyMaterials.length}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Storage Alert Thresholds</p>
                  <p className="text-sm font-semibold text-[#0F172A] mt-1">7 GB / 9 GB / 10 GB (Decimal)</p>
                </div>
              </CardContent>
            </Card>
            <DownloadHistoryManagement />
          </div>
        );
      case 'settings-system':
        return (
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings className="h-5 w-5 text-slate-600" /> System Settings
              </CardTitle>
              <CardDescription>Verified runtime environment and isolation status.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Environment</span>
                <span className="font-semibold text-[#0F172A] uppercase">
                  {process.env.NEXT_PUBLIC_APP_ENV || 'production'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Firebase Project</span>
                <span className="font-semibold text-[#0F172A]">
                  {process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'anjalkaran-staging'}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Video Delivery Provider</span>
                <span className="font-semibold text-[#15803D]">Cloudflare R2 (Private Signed URLs)</span>
              </div>
            </CardContent>
          </Card>
        );
      case 'settings-access':
        return (
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-5 w-5 text-[#15803D]" /> Authorized Administrators
              </CardTitle>
              <CardDescription>Accounts permitted to access the Administration Panel and upload content.</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {ADMIN_EMAILS.map((email) => (
                <div key={email} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-[#0F172A]">{email}</span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#15803D]">
                    Admin
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      default:
        return null;
    }
  };

  const meta = SECTION_META[activeSection] || SECTION_META.overview;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Compact Administration Header + Breadcrumb */}
      <div className="space-y-1 pb-3 border-b border-slate-200">
        {activeSection !== 'overview' && (
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <button
              type="button"
              onClick={() => {
                setOpenFormMode(false);
                setActiveSection('overview');
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#D62927] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Admin Dashboard
            </button>
            <span>/</span>
            <span>{meta.group}</span>
            <span>/</span>
            <span className="text-slate-800 font-medium">{meta.label}</span>
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{meta.label}</h1>
        <p className="text-sm text-slate-600">{meta.subtitle}</p>
      </div>

      <div className="min-h-[520px]">{renderContent()}</div>
    </div>
  );
}

export default function AdminPage() {
  const { userData, isLoading: isDashboardLoading } = useDashboard();
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [openFormMode, setOpenFormMode] = useState<boolean>(false);
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(true);
  const { toast } = useToast();

  const [users, setUsers] = useState<UserData[]>([]);
  const [lessons, setLessons] = useState<LessonSummaryItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([]);
  const [videoClasses, setVideoClasses] = useState<VideoClass[]>([]);
  const [topicMCQs, setTopicMCQs] = useState<TopicMCQ[]>([]);
  const [bankedQuestions, setBankedQuestions] = useState<BankedQuestion[]>([]);
  const [reasoningQuestions, setReasoningQuestions] = useState<ReasoningQuestion[]>([]);
  const [scheduledTests, setScheduledTests] = useState<LiveTest[]>([]);
  const [weeklyTests, setWeeklyTests] = useState<WeeklyTest[]>([]);
  const [dailyTests, setDailyTests] = useState<DailyTest[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [qnaUsage, setQnaUsage] = useState<QnAUsage[]>([]);
  const [syllabi, setSyllabi] = useState<SyllabusBlueprint[]>([]);
  const [syllabusMCQs, setSyllabusMCQs] = useState<TopicMCQ[]>([]);
  const [syllabusMaterials, setSyllabusMaterials] = useState<StudyMaterial[]>([]);

  const fetchedSections = React.useRef(new Set<string>());

  const fetchSectionData = useCallback(
    async (section: string) => {
      if (!userData || !ADMIN_EMAILS.includes(userData.email)) return;
      if (fetchedSections.current.has(section)) return;

      setIsLoadingAdminData(true);
      try {
        switch (section) {
          case 'users': {
            const fetchedUsers = await getAllUsers();
            setUsers(fetchedUsers.filter((u) => !ADMIN_EMAILS.includes(u.email)));
            break;
          }
          case 'topics':
          case 'syllabus-topics': {
            const [fetchedCategories, fetchedTopics, sm, sq] = await Promise.all([
              getCategories(),
              getTopics(),
              getSyllabusMaterials(),
              getSyllabusMCQs(),
            ]);
            setCategories(fetchedCategories);
            setTopics(fetchedTopics);
            setSyllabusMaterials(sm);
            setSyllabusMCQs(sq);
            break;
          }
          case 'study-material': {
            const mats = await getStudyMaterials();
            setStudyMaterials(mats);
            break;
          }
          case 'video-classes': {
            const vids = await getVideoClasses();
            setVideoClasses(vids);
            break;
          }
          case 'question-hub': {
            const [tMcqs, bank, tps] = await Promise.all([
              getTopicMCQs(),
              getQuestionBankDocuments(),
              topics.length ? Promise.resolve(topics) : getTopics(),
            ]);
            setTopicMCQs(tMcqs);
            setBankedQuestions(bank);
            if (!topics.length) setTopics(tps);
            break;
          }
          case 'topic-mcq': {
            const tMcqs = await getTopicMCQs();
            setTopicMCQs(tMcqs);
            break;
          }
          case 'question-bank': {
            const bank = await getQuestionBankDocuments();
            setBankedQuestions(bank);
            break;
          }
          case 'reasoning-bank': {
            const rBank = await getReasoningQuestions();
            setReasoningQuestions(rBank);
            break;
          }
          case 'test-series': {
            const [wTests, dTests, lTests, bank] = await Promise.all([
              getWeeklyTests(),
              getDailyTests(),
              getLiveTests(true),
              bankedQuestions.length ? Promise.resolve(bankedQuestions) : getQuestionBankDocuments(),
            ]);
            setWeeklyTests(wTests);
            setDailyTests(dTests);
            setScheduledTests(lTests);
            if (!bankedQuestions.length) setBankedQuestions(bank);
            break;
          }
          case 'scheduled-tests': {
            const tests = await getLiveTests(true);
            setScheduledTests(tests);
            break;
          }
          case 'weekly-tests': {
            const wTests = await getWeeklyTests();
            setWeeklyTests(wTests);
            break;
          }
          case 'daily-tests': {
            const dTests = await getDailyTests();
            setDailyTests(dTests);
            break;
          }
          case 'feedback': {
            const feed = await getAllFeedback();
            setFeedback(feed);
            break;
          }
          case 'analytics': {
            const usage = await getQnAUsage();
            setQnaUsage(usage);
            break;
          }
          case 'syllabi': {
            const sys = await getSyllabi();
            setSyllabi(sys);
            break;
          }
          case 'syllabus-points': {
            const [sm, sq] = await Promise.all([getSyllabusMaterials(), getSyllabusMCQs()]);
            setSyllabusMaterials(sm);
            setSyllabusMCQs(sq);
            break;
          }
        }
        fetchedSections.current.add(section);
      } catch (error) {
        console.error(`Failed to fetch data for ${section}:`, error);
        toast({ title: 'Error', description: `Could not load ${section} data.`, variant: 'destructive' });
      } finally {
        setIsLoadingAdminData(false);
      }
    },
    [userData, toast, topics, bankedQuestions]
  );

  useEffect(() => {
    const initAdmin = async () => {
      if (!userData || !ADMIN_EMAILS.includes(userData.email)) {
        setIsLoadingAdminData(false);
        return;
      }
      setIsLoadingAdminData(true);
      try {
        const db = getFirebaseDb();
        const [fetchedUsers, fetchedMaterials, fetchedFeedback, lessonSnap] = await Promise.all([
          getAllUsers(),
          getStudyMaterials(),
          getAllFeedback().catch(() => [] as Feedback[]),
          db ? getDocs(collection(db, 'lessons')) : Promise.resolve(null),
        ]);

        setUsers(fetchedUsers.filter((u) => !ADMIN_EMAILS.includes(u.email)));
        setStudyMaterials(fetchedMaterials);
        setFeedback(fetchedFeedback);
        if (lessonSnap) {
          setLessons(
            lessonSnap.docs.map((d) => {
              const data = d.data() || {};
              return {
                id: d.id,
                title: String(data.title || d.id),
                status: String(data.status || 'DRAFT'),
                updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
              };
            })
          );
        }
        fetchedSections.current.add('users');
        fetchedSections.current.add('study-material');
        fetchedSections.current.add('feedback');
      } catch (e) {
        console.error('Admin overview fetch failed:', e);
      } finally {
        setIsLoadingAdminData(false);
      }
    };
    initAdmin();
  }, [userData]);

  useEffect(() => {
    if (activeSection !== 'overview') {
      fetchSectionData(activeSection);
    }
  }, [activeSection, fetchSectionData]);

  useEffect(() => {
    const handleSwitchSection = (e: CustomEvent<{ section: string; topicId?: string }>) => {
      setOpenFormMode(false);
      setActiveSection(e.detail.section);
      if (e.detail.topicId) {
        sessionStorage.setItem('highlight_topic_id', e.detail.topicId);
      }
    };
    window.addEventListener('switch-admin-section' as any, handleSwitchSection);
    return () => window.removeEventListener('switch-admin-section' as any, handleSwitchSection);
  }, []);

  if (isDashboardLoading || isLoadingAdminData) {
    return (
      <div className="flex h-[50vh] w-full items-center justify-center flex-col gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
        <p className="text-sm text-slate-500">Loading Admin Dashboard...</p>
      </div>
    );
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex h-[50vh] w-full items-center justify-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
        </div>
      }
    >
      <AdminContent
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        openFormMode={openFormMode}
        setOpenFormMode={setOpenFormMode}
        fetchAdminData={() => fetchSectionData(activeSection)}
        users={users}
        lessons={lessons}
        categories={categories}
        topics={topics}
        studyMaterials={studyMaterials}
        videoClasses={videoClasses}
        topicMCQs={topicMCQs}
        bankedQuestions={bankedQuestions}
        reasoningQuestions={reasoningQuestions}
        scheduledTests={scheduledTests}
        weeklyTests={weeklyTests}
        dailyTests={dailyTests}
        feedback={feedback}
        qnaUsage={qnaUsage}
        syllabi={syllabi}
        syllabusMCQs={syllabusMCQs}
        syllabusMaterials={syllabusMaterials}
      />
    </React.Suspense>
  );
}
