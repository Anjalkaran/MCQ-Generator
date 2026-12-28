"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, getDocs, query, where } from 'firebase/firestore';
import { useDashboard } from '@/context/dashboard-context';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
import PaymentButton from '@/components/quiz/payment-button';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DEFAULT_EXAM_CYCLES,
  STANDALONE_PRICES_INR,
  formatIstDate,
  resolveApprovedPackage,
  type CourseType,
  type ExamCycleConfig,
  type PurchasableExamCode,
} from '@/lib/subscriptions/course-catalog';
import { resolveExamEntitlement } from '@/lib/subscriptions/entitlements';
import {
  DEFAULT_LAUNCH_CONTROLS,
  formatAvailabilityLabel,
  getOfferingStatusForExams,
  type LaunchControlsConfig,
} from '@/lib/launch-controls';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Lang = 'en' | 'ta' | 'hi';

const UI_COPY: Record<Lang, Record<string, string>> = {
  en: {
    pageTitle: 'Courses & Subscriptions',
    pageSubtitle: 'Choose Complete Course or Test Batch for your departmental examination.',
    myCourses: 'My Courses & Active Access',
    chooseType: '1. Choose Course Type',
    completeTitle: 'Complete Course',
    completeSub: 'Video Masterclasses + Study Materials + All MCQs & Mock Tests',
    completeValidity: 'Valid until applicable examination',
    testTitle: 'Test Batch Only',
    testSub: 'Topic MCQs + Syllabus Tests + Daily/Weekly/Mock Tests + PYQs (No Videos/PDFs)',
    testValidity: '90 days from payment activation',
    chooseExams: '2. Select Examination(s)',
    ipComingSoon: 'Inspector of Posts (IP) — Coming Soon (Not available for purchase)',
    summaryTitle: '3. Order Summary',
    standaloneTotal: 'Individual Course Total',
    comboSavings: 'Combination Savings',
    finalPayable: 'Final Amount Payable',
    validityLabel: 'Validity',
    oneTimeNote: 'One-time payment. No automatic recurring charges.',
    continueLearning: 'Continue Learning',
    viewHistory: 'Payment History',
    upgradeOfferTitle: 'Upgrade to Complete Course',
    originalPaidLabel: 'Original Test Batch Paid',
    eligibleCreditLabel: 'Eligible Upgrade Credit',
    completePriceLabel: 'Complete Course Price',
    finalUpgradeLabel: 'Final Upgrade Payable',
    downloadReceipt: 'Download Receipt',
  },
  ta: {
    pageTitle: 'பாடத்திட்டங்கள் & சந்தா',
    pageSubtitle: 'உங்கள் துறைத் தேர்வுக்கு முழுப் பாடத்திட்டம் அல்லது தேர்வுத் தொகுப்பைத் தேர்ந்தெடுக்கவும்.',
    myCourses: 'எனது பாடத்திட்டங்கள் & அணுகல்',
    chooseType: '1. பாடத்திட்ட வகையைத் தேர்ந்தெடுக்கவும்',
    completeTitle: 'முழுப் பாடத்திட்டம் (Complete Course)',
    completeSub: 'வீடியோ வகுப்புகள் + PDF குறிப்புகள் + அனைத்து MCQ & மாதிரித் தேர்வுகள்',
    completeValidity: 'தொடர்புடைய தேர்வு வரை செல்லுபடியாகும்',
    testTitle: 'தேர்வுத் தொகுப்பு மட்டும் (Test Batch)',
    testSub: 'பயிற்சி MCQ + பாடத்திட்டத் தேர்வுகள் + மாதிரித் தேர்வுகள் + PYQ (வீடியோ/PDF இல்லை)',
    testValidity: 'செயல்படுத்தப்பட்ட நாளிலிருந்து 90 நாட்கள்',
    chooseExams: '2. தேர்வுகளைத் தேர்ந்தெடுக்கவும்',
    ipComingSoon: 'Inspector of Posts (IP) — விரைவில் வருகிறது (தற்போது விற்பனைக்கு இல்லை)',
    summaryTitle: '3. கட்டணச் சுருக்கம்',
    standaloneTotal: 'தனித்தனி கட்டண மொத்தம்',
    comboSavings: 'சேர்க்கைச் சேமிப்பு',
    finalPayable: 'செலுத்த வேண்டிய தொகை',
    validityLabel: 'செல்லுபடியாகும் காலம்',
    oneTimeNote: 'ஒருமுறை மட்டுமே கட்டணம். தானியங்கி மாதாந்திர பிடித்தம் இல்லை.',
    continueLearning: 'கற்றலைத் தொடரவும்',
    viewHistory: 'கட்டண வரலாறு',
    upgradeOfferTitle: 'முழுப் பாடத்திட்டத்திற்கு மேம்படுத்தவும்',
    originalPaidLabel: 'முன்பு செலுத்திய தொகை',
    eligibleCreditLabel: 'தகுதியான கழிவு (Credit)',
    completePriceLabel: 'முழுப் பாடத்திட்ட விலை',
    finalUpgradeLabel: 'செலுத்த வேண்டிய மேம்படுத்தல் தொகை',
    downloadReceipt: 'ரசீது பதிவிறக்கம்',
  },
  hi: {
    pageTitle: 'कोर्स और सब्सक्रिप्शन',
    pageSubtitle: 'अपनी विभागीय परीक्षा के लिए कम्प्लीट कोर्स या टेस्ट बैच चुनें।',
    myCourses: 'मेरे कोर्स और सक्रिय एक्सेस',
    chooseType: '1. कोर्स का प्रकार चुनें',
    completeTitle: 'कम्प्लीट कोर्स (Complete Course)',
    completeSub: 'वीडियो मास्टरक्लास + स्टडी मटियल + सभी MCQ और मॉक टेस्ट',
    completeValidity: 'संबंधित परीक्षा तक मान्य',
    testTitle: 'केवल टेस्ट बैच (Test Batch)',
    testSub: 'प्रैक्टिस MCQ + सिलेबस टेस्ट + डेली/वीकली/मॉक टेस्ट + PYQ (वीडियो/PDF नहीं)',
    testValidity: 'पेमेंट एक्टिवेशन से 90 दिन',
    chooseExams: '2. परीक्षा चुनें',
    ipComingSoon: 'Inspector of Posts (IP) — जल्द आ रहा है (खरीद के लिए उपलब्ध नहीं)',
    summaryTitle: '3. ऑर्डर सारांश',
    standaloneTotal: 'व्यक्तिगत कोर्स कुल',
    comboSavings: 'कॉम्बिनेशन बचत',
    finalPayable: 'देय अंतिम राशि',
    validityLabel: 'वैधता',
    oneTimeNote: 'एक बार का भुगतान। कोई ऑटो-रिन्यूअल शुल्क नहीं।',
    continueLearning: 'पढ़ाई जारी रखें',
    viewHistory: 'भुगतान इतिहास',
    upgradeOfferTitle: 'कम्प्लीट कोर्स में अपग्रेड करें',
    originalPaidLabel: 'टेस्ट बैच भुगतान राशि',
    eligibleCreditLabel: 'योग्य अपग्रेड क्रेडिट',
    completePriceLabel: 'कम्प्लीट कोर्स मूल्य',
    finalUpgradeLabel: 'देय अपग्रेड राशि',
    downloadReceipt: 'रसीद डाउनलोड करें',
  },
};

const EXAM_META: Array<{ code: PurchasableExamCode; title: string; subtitle: string }> = [
  { code: 'MTS', title: 'MTS', subtitle: 'Multi Tasking Staff' },
  { code: 'POSTMAN', title: 'Postman / Mail Guard', subtitle: 'Postman & Mail Guard' },
  { code: 'PA', title: 'PA / SA', subtitle: 'Postal / Sorting Assistant' },
];

export default function UpgradePage() {
  const { user, userData, isLoading, setUserData } = useDashboard();
  const { toast } = useToast();
  const router = useRouter();

  const initialLang = ((): Lang => {
    const p = String((userData as any)?.preferredLanguage || 'en').toLowerCase();
    return p === 'ta' || p === 'hi' ? p : 'en';
  })();
  const [lang, setLang] = useState<Lang>(initialLang);
  const [courseType, setCourseType] = useState<CourseType>('test_batch');
  const [launchControls, setLaunchControls] = useState<LaunchControlsConfig>(DEFAULT_LAUNCH_CONTROLS);
  const [selectedExams, setSelectedExams] = useState<PurchasableExamCode[]>(() => {
    const cat = String(userData?.examCategory || 'MTS').toUpperCase();
    return cat === 'POSTMAN' || cat === 'PA' ? [cat] : ['MTS'];
  });
  const [cycles, setCycles] = useState<Record<PurchasableExamCode, ExamCycleConfig>>(DEFAULT_EXAM_CYCLES);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [upgradeQuotes, setUpgradeQuotes] = useState<any[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !user) return;
    getDocs(collection(db, 'examCycles'))
      .then((snap) => {
        if (snap.empty) return;
        const merged = { ...DEFAULT_EXAM_CYCLES };
        snap.docs.forEach((d) => {
          const k = d.id.toUpperCase() as PurchasableExamCode;
          if (k === 'MTS' || k === 'POSTMAN' || k === 'PA') {
            merged[k] = { ...merged[k], ...(d.data() as Partial<ExamCycleConfig>) };
          }
        });
        setCycles(merged);
      })
      .catch(() => {});

    getDocs(query(collection(db, 'payments'), where('userId', '==', user.uid)))
      .then((snap) => {
        setPaymentHistory(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      })
      .catch(() => {});

    fetch('/api/launch-controls')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.controls) setLaunchControls(d.controls);
      })
      .catch(() => {});

    user
      .getIdToken()
      .then((tok) =>
        fetch('/api/payment/upgrade-quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({}),
        })
      )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.quotes) setUpgradeQuotes(d.quotes.filter((q: any) => q.eligible));
      })
      .catch(() => {});
  }, [user]);

  const handleDownloadReceipt = async (paymentId: string) => {
    if (!user) return;
    setDownloadingId(paymentId);
    try {
      const tok = await user.getIdToken();
      const res = await fetch(`/api/payment/receipt?paymentId=${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Receipt unavailable for this payment.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Anjalkaran-Receipt-${paymentId.slice(-10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast({ title: 'Receipt Unavailable', description: e.message, variant: 'destructive' });
    } finally {
      setDownloadingId(null);
    }
  };

  const t = UI_COPY[lang];

  const toggleExam = (code: PurchasableExamCode) => {
    setSelectedExams((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((x) => x !== code) : prev;
      }
      return [...prev, code];
    });
  };

  const resolved = useMemo(() => resolveApprovedPackage(courseType, selectedExams), [courseType, selectedExams]);
  const pkg = resolved.ok ? resolved.pkg : null;

  const myCourses = useMemo(() => {
    return (['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).map((ex) =>
      resolveExamEntitlement(userData as any, ex, cycles)
    );
  }, [userData, cycles]);

  const hasAnyPaidOrExpired = myCourses.some((c) => c.status !== 'none');

  const handleSuccessfulPayment = async (details: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    planType: string;
  }) => {
    if (!user) return;
    try {
      const response = await fetch('/api/payment/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, ...details }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Payment verification failed.');

      toast({
        title: 'Course Activated!',
        description: result.message || 'Your course entitlement is now active.',
      });

      setUserData((prev) =>
        prev
          ? ({
              ...prev,
              isPro: true,
              planTier: result.courseType === 'complete' ? 'premium' : 'pro',
              activePlanId: details.planType,
              proValidUntil: result.proValidUntil ? new Date(result.proValidUntil) : prev.proValidUntil,
            } as any)
          : null
      );
      router.refresh();
    } catch (err: any) {
      toast({
        title: 'Verification Error',
        description: err.message || 'Please contact support with your payment ID.',
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-[#D62927]" />
      </div>
    );
  }

  if (!user || !userData) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardHeader>
          <CardTitle>Sign In Required</CardTitle>
          <CardDescription>Please sign in to view your courses and purchase options.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 px-2 sm:px-4">
      {/* Header + Language Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#0F172A] text-white rounded-2xl p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-[#E8B529]" />
            {t.pageTitle}
          </h1>
          <p className="text-sm text-slate-300 mt-1">{t.pageSubtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl self-start">
          {(['en', 'ta', 'hi'] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors',
                lang === l ? 'bg-[#E8B529] text-[#0F172A]' : 'text-slate-300 hover:text-white'
              )}
            >
              {l === 'en' ? 'English' : l === 'ta' ? 'தமிழ்' : 'हिन्दी'}
            </button>
          ))}
        </div>
      </div>

      {/* Section A: My Courses & Active Subscriptions */}
      {hasAnyPaidOrExpired && (
        <Card className="border-slate-200 bg-[#F8FAFC]">
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-lg text-[#0F172A] flex items-center gap-2">
              <Award className="h-5 w-5 text-[#15803D]" />
              {t.myCourses}
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowHistory((s) => !s)}
              className="text-xs"
            >
              <CreditCard className="h-3.5 w-3.5 mr-1.5" />
              {t.viewHistory} ({paymentHistory.length})
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {myCourses.map((c) => (
                <div
                  key={c.examCategory}
                  className={cn(
                    'rounded-xl border p-4 bg-white flex flex-col justify-between gap-3',
                    c.hasAccess ? 'border-emerald-200' : 'border-slate-200 opacity-85'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A] text-base">{c.examCategory}</span>
                      <span
                        className={cn(
                          'text-[11px] font-bold px-2 py-0.5 rounded-full uppercase',
                          c.status === 'active'
                            ? 'bg-emerald-50 text-[#15803D]'
                            : c.status === 'expired'
                            ? 'bg-amber-50 text-amber-700'
                            : c.status === 'refunded'
                            ? 'bg-rose-50 text-[#D62927]'
                            : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {c.status === 'none' ? 'Not Purchased' : c.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-700 mt-1">{c.packageName}</p>
                    {c.purchasedAt && (
                      <p className="text-xs text-slate-500 mt-1">
                        Purchased: {formatIstDate(c.purchasedAt)}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 mt-1">{c.validityLabel}</p>
                    {c.examCycleId && (
                      <p className="text-[11px] text-slate-500 mt-0.5">Cycle: {c.examCycleId}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {c.hasMcqAndTestAccess && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">MCQs &amp; Tests</span>
                      )}
                      {c.hasVideoAccess && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#15803D]">Videos</span>
                      )}
                      {c.hasPremiumPdfAccess && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#15803D]">Study PDFs</span>
                      )}
                    </div>
                  </div>
                  {c.hasAccess && (
                    <Button
                      size="sm"
                      onClick={() => router.push('/dashboard/syllabus')}
                      className="w-full bg-[#0F172A] hover:bg-slate-800 text-white"
                    >
                      {t.continueLearning}
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {upgradeQuotes.length > 0 && (
              <div className="rounded-xl border-2 border-[#E8B529] bg-amber-50/40 p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#D62927]" />
                  {t.upgradeOfferTitle}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {upgradeQuotes.map((q: any) => (
                    <div key={q.targetPackage.id} className="rounded-xl bg-white border border-slate-200 p-4 space-y-2 text-xs">
                      <div className="font-bold text-sm text-[#0F172A]">{q.targetPackage.name}</div>
                      <div className="text-slate-600">Exams: {q.targetPackage.includedExams.join(' + ')} • Valid until applicable exam</div>
                      <div className="space-y-1 pt-1 border-t border-slate-100">
                        <div className="flex justify-between">
                          <span className="text-slate-600">{t.completePriceLabel}</span>
                          <span>₹{(q.completeCoursePricePaise / 100).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[#15803D] font-semibold">
                          <span>{t.eligibleCreditLabel}</span>
                          <span>− ₹{(q.eligibleCreditPaise / 100).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between font-bold text-sm text-[#0F172A] pt-1 border-t">
                          <span>{t.finalUpgradeLabel}</span>
                          <span className="text-[#D62927]">₹{(q.finalPayablePaise / 100).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                      <PaymentButton
                        user={userData}
                        amount={q.finalPayablePaise / 100}
                        planType={q.targetPackage.id}
                        packageName={`${q.targetPackage.name} (Upgrade)`}
                        courseType="complete"
                        exams={q.targetPackage.includedExams}
                        isUpgrade
                        label={`${t.upgradeOfferTitle} — ₹${(q.finalPayablePaise / 100).toLocaleString('en-IN')}`}
                        onPaymentSuccess={handleSuccessfulPayment}
                        onPaymentError={() => {}}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {showHistory && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-[#0F172A] mb-2">Verified Payment History</h3>
                {paymentHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">No verified payment records found for this account.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {paymentHistory.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div>
                          <span className="font-semibold text-[#0F172A]">{p.planName || p.planId}</span>
                          <span className="text-slate-500 ml-2">ID: {p.paymentId || p.id}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#15803D]">₹{p.amountInr}</span>
                          <span className="uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">{p.status}</span>
                          {p.status === 'verified' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={downloadingId === (p.paymentId || p.id)}
                              onClick={() => handleDownloadReceipt(p.paymentId || p.id)}
                              className="h-7 text-[11px]"
                            >
                              {downloadingId === (p.paymentId || p.id) ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Download className="h-3 w-3 mr-1" />
                              )}
                              {t.downloadReceipt}
                            </Button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Receipt unavailable</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Section B: Course Selection & Pricing Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* Step 1: Course Type */}
          <Card className="border-slate-200 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-[#0F172A]">{t.chooseType}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCourseType('complete')}
                className={cn(
                  'text-left rounded-xl border-2 p-4 transition-colors',
                  courseType === 'complete'
                    ? 'border-[#D62927] bg-red-50/40'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                    <PlayCircle className="h-4 w-4 text-[#D62927]" />
                    {t.completeTitle}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#E8B529]/25 text-[#0F172A]">
                    Full Access
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-2">{t.completeSub}</p>
                <p className="text-xs font-semibold text-[#15803D] mt-2 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {t.completeValidity}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setCourseType('test_batch')}
                className={cn(
                  'text-left rounded-xl border-2 p-4 transition-colors',
                  courseType === 'test_batch'
                    ? 'border-[#D62927] bg-red-50/40'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-[#0F172A]" />
                    {t.testTitle}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    90 Days
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-2">{t.testSub}</p>
                <p className="text-xs font-semibold text-slate-700 mt-2 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {t.testValidity}
                </p>
              </button>
            </CardContent>
          </Card>

          {/* Step 2: Select Examinations */}
          <Card className="border-slate-200 bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-[#0F172A]">{t.chooseExams}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {EXAM_META.map((ex) => {
                  const selected = selectedExams.includes(ex.code);
                  const unitPrice = STANDALONE_PRICES_INR[courseType][ex.code];
                  return (
                    <button
                      key={ex.code}
                      type="button"
                      onClick={() => toggleExam(ex.code)}
                      className={cn(
                        'rounded-xl border-2 p-4 text-left transition-colors flex flex-col justify-between',
                        selected
                          ? 'border-[#15803D] bg-emerald-50/40'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#0F172A]">{ex.title}</div>
                          <div className="text-xs text-slate-500">{ex.subtitle}</div>
                        </div>
                        <CheckCircle2
                          className={cn(
                            'h-5 w-5 shrink-0',
                            selected ? 'text-[#15803D]' : 'text-slate-300'
                          )}
                        />
                      </div>
                      <div className="mt-3 text-lg font-extrabold text-[#0F172A]">
                        ₹{unitPrice.toLocaleString('en-IN')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* IP Coming Soon Notice (Explicitly Disabled) */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>{t.ipComingSoon}</span>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8B529]/30 text-[#0F172A] shrink-0">
                  Coming Soon
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Step 3: Order Summary */}
        <div>
          <Card className="border-2 border-[#0F172A] bg-white sticky top-4">
            <CardHeader className="bg-[#0F172A] text-white rounded-t-xl pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#E8B529]" />
                {t.summaryTitle}
              </CardTitle>
              <CardDescription className="text-slate-300 text-xs">
                {pkg ? pkg.name : 'Select examinations'}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {pkg && (
                <>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Selected Exams</span>
                      <span className="font-semibold text-[#0F172A]">{pkg.includedExams.join(' + ')}</span>
                    </div>
                    {pkg.combinationSavingsInr > 0 && (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>{t.standaloneTotal}</span>
                          <span>₹{pkg.standaloneTotalInr.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[#15803D] font-semibold">
                          <span>{t.comboSavings}</span>
                          <span>− ₹{pkg.combinationSavingsInr.toLocaleString('en-IN')}</span>
                        </div>
                      </>
                    )}
                    <div className="border-t border-slate-200 pt-2 flex justify-between items-baseline">
                      <span className="font-bold text-[#0F172A]">{t.finalPayable}</span>
                      <span className="text-2xl font-extrabold text-[#D62927]">
                        ₹{pkg.priceInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 text-xs space-y-1.5">
                    <div className="font-bold text-[#0F172A]">{t.validityLabel}</div>
                    <p className="text-slate-600">
                      {pkg.courseType === 'complete'
                        ? 'Valid until the applicable examination. Examination date to be announced.'
                        : '90 days from successful payment activation'}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-700">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                      Topic, Syllabus, Daily, Weekly &amp; Mock Tests + PYQs
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                      English, Tamil &amp; Hindi Content
                    </li>
                    <li className="flex items-center gap-2">
                      {pkg.features.videoAccess === 'all_premium' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                      {pkg.features.videoAccess === 'all_premium'
                        ? 'Full Protected Video Masterclasses & Study PDFs'
                        : 'Video Masterclasses & Premium PDFs NOT included'}
                    </li>
                  </ul>

                  {(() => {
                    const offeringMap =
                      pkg.courseType === 'complete' ? launchControls.completeCourse : launchControls.testBatch;
                    const pkgAvailability = getOfferingStatusForExams(offeringMap, pkg.includedExams);
                    if (pkgAvailability !== 'OPEN') {
                      return (
                        <div className="space-y-2">
                          <Button
                            type="button"
                            disabled
                            className="w-full min-h-[44px] rounded-xl font-bold bg-slate-200 text-slate-600 cursor-not-allowed"
                          >
                            <Clock className="h-4 w-4 mr-2" />
                            {formatAvailabilityLabel(pkgAvailability, true)}
                          </Button>
                          <p className="text-[11px] text-center text-amber-700 font-medium">
                            {pkg.courseType === 'complete'
                              ? 'Complete Course details & pricing shown above. Test Batch is currently open for registration.'
                              : 'Registration for this selection is currently unavailable.'}
                          </p>
                        </div>
                      );
                    }
                    return (
                      <PaymentButton
                        user={userData}
                        amount={pkg.priceInr}
                        planType={pkg.id}
                        packageName={pkg.name}
                        courseType={pkg.courseType}
                        exams={pkg.includedExams}
                        onPaymentSuccess={handleSuccessfulPayment}
                        onPaymentError={() => {}}
                      />
                    );
                  })()}

                  <div className="pt-2 border-t border-slate-100 text-center">
                    <a
                      href="/book-request"
                      className="text-xs font-bold text-[#D62927] hover:underline inline-flex items-center gap-1"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Printed Books Coming Soon — Register Your Interest
                    </a>
                  </div>

                  <p className="text-[11px] text-center text-slate-500 flex items-center justify-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                    {t.oneTimeNote}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
