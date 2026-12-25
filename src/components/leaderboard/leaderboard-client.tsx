"use client";

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDashboard } from '@/context/dashboard-context';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Award, ChevronLeft, ChevronRight, Clock, Lock, Shield, TrendingUp, Trophy, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PurchasableExamCode } from '@/lib/subscriptions/course-catalog';
import type { RankingPeriod } from '@/lib/leaderboard/ranking-engine';

interface LeaderboardClientProps {
  initialSnapshot: any;
  pastWeeklyTests: Array<{ id: string; title: string; examCategory?: string }>;
  pastDailyTests: Array<{ id: string; title: string; examCategory?: string }>;
}

const LABELS = {
  English: {
    title: 'Competitive & Practice Leaderboard',
    subtitle: 'Fair, examination-wise rankings (IST) using first-attempt accuracy and verified mock/live tests.',
    weekly: 'Weekly',
    monthly: 'Monthly',
    allTime: 'All-Time',
    scheduledTests: 'Scheduled / Mock Tests',
    yourRank: 'Your Standing',
    privacyTitle: 'Privacy & Display Name',
    optOutLabel: 'Opt out of public leaderboard',
    savePref: 'Save Privacy',
    noData: 'No eligible participants in this period yet.',
  },
  Tamil: {
    title: 'போட்டி & பயிற்சி தரவரிசை',
    subtitle: 'முதல் முயற்சி துல்லியம் மற்றும் சரிபார்க்கப்பட்ட தேர்வுகள் அடிப்படையிலான தேர்வு வாரியான தரவரிசை.',
    weekly: 'வாராந்திரம்',
    monthly: 'மாதாந்திரம்',
    allTime: 'முழு காலம்',
    scheduledTests: 'நேரலை / மாதிரித் தேர்வுகள்',
    yourRank: 'உங்கள் நிலை',
    privacyTitle: 'தனியுரிமை & பெயர் விருப்பம்',
    optOutLabel: 'பொது தரவரிசையிலிருந்து விலகுக',
    savePref: 'சேமி',
    noData: 'இந்த காலகட்டத்தில் தகுதியான பங்கேற்பாளர்கள் இன்னும் இல்லை.',
  },
  Hindi: {
    title: 'प्रतियोगी एवं अभ्यास लीडरबोर्ड',
    subtitle: 'प्रथम-प्रयास सटीकता और सत्यापित मॉक/लाइव परीक्षाओं पर आधारित परीक्षा-वार रैंकिंग (IST)।',
    weekly: 'साप्ताहिक',
    monthly: 'मासिक',
    allTime: 'सर्वकालिक',
    scheduledTests: 'शेड्यूल / मॉक टेस्ट',
    yourRank: 'आपकी रैंकिंग',
    privacyTitle: 'गोपनीयता एवं प्रदर्शन नाम',
    optOutLabel: 'सार्वजनिक लीडरबोर्ड से बाहर रहें',
    savePref: 'सहेजें',
    noData: 'इस अवधि में अभी कोई पात्र प्रतिभागी नहीं है।',
  },
};

export function LeaderboardClient({
  initialSnapshot,
  pastWeeklyTests,
  pastDailyTests,
}: LeaderboardClientProps) {
  const { user, userData, preferredLanguage } = useDashboard();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const urlTestId = searchParams.get('liveTestId') || '';

  const t = LABELS[preferredLanguage] || LABELS.English;

  const defaultExam = ((): PurchasableExamCode => {
    const c = String(userData?.examCategory || 'MTS').toUpperCase();
    return c === 'POSTMAN' ? 'POSTMAN' : c === 'PA' ? 'PA' : 'MTS';
  })();

  const [exam, setExam] = useState<PurchasableExamCode>(defaultExam);
  const [period, setPeriod] = useState<RankingPeriod>('weekly');
  const [activeTab, setActiveTab] = useState<string>(urlTestId ? 'tests' : 'weekly');
  const [page, setPage] = useState(1);
  const [snapshot, setSnapshot] = useState<any>(initialSnapshot);
  const [loading, setLoading] = useState(false);

  // Privacy prefs
  const [optOut, setOptOut] = useState(false);
  const [alias, setAlias] = useState('');
  const [savingPref, setSavingPref] = useState(false);

  // Scheduled test ranking
  const allTests = [...pastWeeklyTests, ...pastDailyTests];
  const [selectedTestId, setSelectedTestId] = useState<string>(urlTestId || allTests[0]?.id || '');
  const [testRanking, setTestRanking] = useState<any>(null);
  const [loadingTest, setLoadingTest] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const tok = user ? await user.getIdToken().catch(() => null) : null;
        const res = await fetch(
          `/api/leaderboard?exam=${exam}&period=${period}&page=${page}&pageSize=20`,
          { headers: tok ? { Authorization: `Bearer ${tok}` } : {} }
        );
        if (res.ok && active) {
          const data = await res.json();
          setSnapshot(data);
          if (data.viewerSummary) {
            setOptOut(Boolean(data.viewerSummary.rankingOptOut));
            setAlias(String(data.viewerSummary.publicDisplayName || ''));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [exam, period, page, user]);

  useEffect(() => {
    if (activeTab !== 'tests' || !selectedTestId) return;
    let active = true;
    const loadTest = async () => {
      setLoadingTest(true);
      try {
        const tok = user ? await user.getIdToken().catch(() => null) : null;
        const res = await fetch(
          `/api/leaderboard/test?testId=${encodeURIComponent(selectedTestId)}&exam=${exam}`,
          { headers: tok ? { Authorization: `Bearer ${tok}` } : {} }
        );
        if (res.ok && active) {
          setTestRanking(await res.json());
        }
      } finally {
        if (active) setLoadingTest(false);
      }
    };
    loadTest();
    return () => {
      active = false;
    };
  }, [activeTab, selectedTestId, exam, user]);

  const handleSavePrivacy = async () => {
    if (!user) return;
    setSavingPref(true);
    try {
      const tok = await user.getIdToken();
      const res = await fetch('/api/leaderboard/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ rankingOptOut: optOut, publicDisplayName: alias }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update privacy settings.');
      toast({ title: 'Privacy preferences saved' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setSavingPref(false);
    }
  };

  const entries: any[] = snapshot?.entries || [];
  const topThree = entries.slice(0, 3);
  const viewer = snapshot?.viewerSummary;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header + Exam Selector */}
      <div className="rounded-2xl bg-[#0F172A] text-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-[#E8B529]" />
            {t.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setExam(code);
                setPage(1);
              }}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-bold transition-colors',
                exam === code
                  ? 'bg-[#D62927] text-white'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              )}
            >
              {code === 'PA' ? 'PA / SA' : code === 'POSTMAN' ? 'Postman / MG' : 'MTS'}
            </button>
          ))}
        </div>
      </div>

      {/* Viewer Personal Standing + Privacy Controls */}
      {user && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 border-slate-200 bg-[#F8FAFC]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#15803D]" />
                {t.yourRank} ({exam} • {snapshot?.periodKey || period})
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              {viewer?.entry ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Rank</div>
                    <div className="text-2xl font-extrabold text-[#0F172A]">
                      {viewer.entry.eligible && viewer.entry.rank > 0 ? `#${viewer.entry.rank}` : 'Unranked'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Points</div>
                    <div className="text-xl font-bold text-[#D62927]">{viewer.entry.points} / 1000</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">1st-Attempt Acc.</div>
                    <div className="text-lg font-bold text-[#15803D]">{viewer.entry.firstAttemptAccuracyPct}%</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Unique Qs</div>
                    <div className="text-lg font-bold text-[#0F172A]">{viewer.entry.uniqueQuestionsCount}</div>
                  </div>
                  {typeof viewer.entry.rankMovement === 'number' && viewer.entry.rankMovement !== 0 && (
                    <div className="text-xs font-bold text-[#15803D] flex items-center gap-1">
                      <TrendingUp className="h-3.5 w-3.5" />
                      {viewer.entry.rankMovement > 0 ? `+${viewer.entry.rankMovement}` : viewer.entry.rankMovement}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  Complete practice quizzes and mock tests in {exam} to appear in your personal standing.
                </p>
              )}
              {viewer?.entry?.eligibilityProgressText && (
                <p className="text-xs text-amber-700 font-medium">{viewer.entry.eligibilityProgressText}</p>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <Shield className="h-4 w-4 text-[#0F172A]" />
                {t.privacyTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span>{t.optOutLabel}</span>
                <Switch checked={optOut} onCheckedChange={setOptOut} />
              </div>
              <div className="flex gap-2">
                <Input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Public alias (optional)"
                  className="h-8 text-xs"
                />
                <Button size="sm" onClick={handleSavePrivacy} disabled={savingPref} className="h-8 bg-[#0F172A] text-white">
                  {t.savePref}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Period & Competitive Test Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v);
          if (v === 'weekly' || v === 'monthly' || v === 'all_time') {
            setPeriod(v);
            setPage(1);
          }
        }}
      >
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full h-auto gap-1 bg-slate-100 p-1 rounded-xl">
          <TabsTrigger value="weekly" className="text-xs font-bold py-2">{t.weekly}</TabsTrigger>
          <TabsTrigger value="monthly" className="text-xs font-bold py-2">{t.monthly}</TabsTrigger>
          <TabsTrigger value="all_time" className="text-xs font-bold py-2">{t.allTime}</TabsTrigger>
          <TabsTrigger value="tests" className="text-xs font-bold py-2">{t.scheduledTests}</TabsTrigger>
        </TabsList>

        {(['weekly', 'monthly', 'all_time'] as RankingPeriod[]).map((pKey) => (
          <TabsContent key={pKey} value={pKey} className="space-y-4 mt-4">
            {/* Top 3 Highlight Cards */}
            {topThree.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {topThree.map((e: any) => (
                  <div
                    key={e.userId}
                    className={cn(
                      'rounded-xl border p-4 bg-white flex items-center justify-between gap-3',
                      e.rank === 1 ? 'border-[#E8B529] bg-amber-50/30' : 'border-slate-200'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'h-10 w-10 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0',
                          e.rank === 1
                            ? 'bg-[#E8B529] text-[#0F172A]'
                            : e.rank === 2
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-amber-700 text-white'
                        )}
                      >
                        #{e.rank}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#0F172A] truncate">{e.publicName}</div>
                        <div className="text-xs text-slate-500">
                          {e.firstAttemptAccuracyPct}% 1st-Attempt • {e.uniqueQuestionsCount} Qs
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-base text-[#D62927]">{e.points}</div>
                      <div className="text-[10px] text-slate-500 uppercase">pts</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Ranked Table */}
            <Card className="border-slate-200">
              <CardHeader className="pb-2 flex flex-row items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-base text-[#0F172A]">
                    {exam} — {snapshot?.periodKey} ({snapshot?.totalEligibleParticipants || 0} Eligible)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Weights: 50% 1st-Attempt Accuracy • 30% Mock/Live Tests • 10% Consistency • 10% Unique Qs
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="py-10 text-center text-sm text-slate-500">Loading rankings...</div>
                ) : entries.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">{t.noData}</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Rank</TableHead>
                          <TableHead>Candidate</TableHead>
                          <TableHead className="text-right">Points</TableHead>
                          <TableHead className="text-right">1st-Acc</TableHead>
                          <TableHead className="text-right hidden sm:table-cell">Days</TableHead>
                          <TableHead className="text-right hidden sm:table-cell">Unique Qs</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {entries.map((e: any) => (
                          <TableRow key={e.userId}>
                            <TableCell className="font-mono font-bold">#{e.rank}</TableCell>
                            <TableCell className="font-semibold text-[#0F172A]">{e.publicName}</TableCell>
                            <TableCell className="text-right font-bold text-[#D62927]">{e.points}</TableCell>
                            <TableCell className="text-right text-[#15803D] font-semibold">
                              {e.firstAttemptAccuracyPct}%
                            </TableCell>
                            <TableCell className="text-right hidden sm:table-cell">{e.activeDays}</TableCell>
                            <TableCell className="text-right hidden sm:table-cell">{e.uniqueQuestionsCount}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {snapshot?.totalEligibleParticipants > 20 && (
                  <div className="flex items-center justify-end gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs font-semibold">Page {page}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page * 20 >= snapshot.totalEligibleParticipants}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}

        {/* Individual Scheduled / Mock Test Ranking */}
        <TabsContent value="tests" className="space-y-4 mt-4">
          <Card className="border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-[#0F172A] flex items-center gap-2">
                <Award className="h-4 w-4 text-[#D62927]" />
                Individual Scheduled &amp; Live Test Ranking ({exam})
              </CardTitle>
              <CardDescription className="text-xs">
                First eligible competitive attempt only. Ranked by verified marks, accuracy, fewer wrong answers, and completion time.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {allTests.length > 0 && (
                <Select value={selectedTestId} onValueChange={setSelectedTestId}>
                  <SelectTrigger className="w-full sm:max-w-md">
                    <SelectValue placeholder="Select a scheduled test" />
                  </SelectTrigger>
                  <SelectContent>
                    {allTests.map((tst) => (
                      <SelectItem key={tst.id} value={tst.id}>
                        {tst.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {loadingTest ? (
                <div className="py-8 text-center text-sm text-slate-500">Loading test rankings...</div>
              ) : testRanking && testRanking.published === false ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Rankings will be published after the scheduled test closes ({testRanking.closesAt}).
                  </span>
                </div>
              ) : !testRanking?.entries?.length ? (
                <div className="py-8 text-center text-sm text-slate-500">{t.noData}</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Rank</TableHead>
                        <TableHead>Candidate</TableHead>
                        <TableHead className="text-right">Marks</TableHead>
                        <TableHead className="text-right">Accuracy</TableHead>
                        <TableHead className="text-right">Percentile</TableHead>
                        <TableHead className="text-right hidden sm:table-cell">Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {testRanking.entries.map((e: any) => (
                        <TableRow key={e.userId}>
                          <TableCell className="font-mono font-bold">#{e.rank}</TableCell>
                          <TableCell className="font-semibold">{e.publicName}</TableCell>
                          <TableCell className="text-right font-bold text-[#0F172A]">
                            {e.score}/{e.totalQuestions}
                          </TableCell>
                          <TableCell className="text-right text-[#15803D]">{e.accuracyPct}%</TableCell>
                          <TableCell className="text-right font-semibold">{e.percentile}%ile</TableCell>
                          <TableCell className="text-right hidden sm:table-cell">
                            <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                              <Clock className="h-3 w-3" /> {Math.floor(e.durationInSeconds / 60)}m {e.durationInSeconds % 60}s
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
