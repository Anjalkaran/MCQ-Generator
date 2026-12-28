"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import {
  PlayCircle,
  BookOpen,
  CheckCircle2,
  Languages,
  Smartphone,
  ShieldCheck,
  MessageCircle,
  ChevronRight,
  HelpCircle,
  Scale,
  Clock,
  Youtube,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { GovernmentDisclaimer } from '@/components/government-disclaimer';
import { SUPPORT_WHATSAPP_URL, OFFICIAL_YOUTUBE_URL } from '@/lib/constants';

type LandingLang = 'en' | 'ta' | 'hi';

const COPY: Record<
  LandingLang,
  {
    badge: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    login: string;
    register: string;
    coursesTitle: string;
    coursesSub: string;
    demoTitle: string;
    demoSub: string;
    createFreeAccount: string;
    watchYoutube: string;
    featuresTitle: string;
    faqTitle: string;
  }
> = {
  en: {
    badge: 'ANJALKARAN ACADEMY • DEPARTMENT OF POSTS EXAMS',
    headline: 'Prepare for Your Postal Promotion Examination',
    subheadline:
      'Learn concepts, practise questions and improve your performance with exam-focused classes in Tamil, Hindi and English.',
    primaryCta: 'Watch Free Class',
    secondaryCta: 'Explore Courses',
    login: 'Login',
    register: 'Register Free',
    coursesTitle: 'Choose Your Examination',
    coursesSub: 'Syllabus-mapped topics, video classes, study notes and mock tests.',
    demoTitle: 'Free Demonstration Class',
    demoSub: 'Experience how Anjalkaran Academy teaches postal rules simply before you register.',
    createFreeAccount: 'Create Free Account',
    watchYoutube: 'Watch on Official YouTube',
    featuresTitle: 'Built for Working Postal Employees',
    faqTitle: 'Frequently Asked Questions',
  },
  ta: {
    badge: 'அஞ்சல்காரன் அகாடமி • அஞ்சல் துறை தேர்வுகள்',
    headline: 'உங்கள் அஞ்சல் துறை பதவி உயர்வு தேர்வுக்கு தயாராகுங்கள்',
    subheadline:
      'தமிழ், இந்தி மற்றும் ஆங்கிலத்தில் பாட வகுப்புகள், குறிப்புகள் மற்றும் மாதிரித் தேர்வுகளுடன் எளிதாகப் படியுங்கள்.',
    primaryCta: 'இலவச வகுப்பு பார்க்க',
    secondaryCta: 'பாடப்பிரிவுகள்',
    login: 'உள்நுழைக',
    register: 'இலவச பதிவு',
    coursesTitle: 'உங்கள் தேர்வைத் தேர்ந்தெடுக்கவும்',
    coursesSub: 'பாடத்திட்ட வாரியான காணொளி வகுப்புகள், குறிப்புகள் மற்றும் மாதிரித் தேர்வுகள்.',
    demoTitle: 'இலவச மாதிரி வகுப்பு',
    demoSub: 'பதிவு செய்வதற்கு முன் அஞ்சல் துறை விதிகளை எளிதாகக் கற்கும் முறையைப் பாருங்கள்.',
    createFreeAccount: 'இலவச கணக்கு உருவாக்க',
    watchYoutube: 'YouTube-இல் பார்க்க',
    featuresTitle: 'அஞ்சல் துறை ஊழியர்களுக்காக உருவாக்கப்பட்டது',
    faqTitle: 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
  },
  hi: {
    badge: 'अंजलकरन अकादमी • डाक विभाग परीक्षाएँ',
    headline: 'अपनी डाक विभाग पदोन्नति परीक्षा की तैयारी करें',
    subheadline:
      'तमिल, हिंदी और अंग्रेज़ी में परीक्षा-केंद्रित कक्षाओं, नोट्स और अभ्यास प्रश्नों के साथ तैयारी करें।',
    primaryCta: 'निःशुल्क क्लास देखें',
    secondaryCta: 'कोर्स देखें',
    login: 'लॉगिन',
    register: 'निःशुल्क पंजीकरण',
    coursesTitle: 'अपनी परीक्षा चुनें',
    coursesSub: 'पाठ्यक्रम-आधारित विषय, वीडियो कक्षाएँ, नोट्स और मॉक टेस्ट।',
    demoTitle: 'निःशुल्क डेमो क्लास',
    demoSub: 'पंजीकरण से पहले देखें कि अंजलकरन अकादमी डाक नियम सरलता से कैसे पढ़ाती है।',
    createFreeAccount: 'निःशुल्क खाता बनाएँ',
    watchYoutube: 'YouTube पर देखें',
    featuresTitle: 'डाक कर्मचारियों के लिए विशेष रूप से निर्मित',
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',
  },
};

const COURSES = [
  {
    id: 'MTS',
    name: 'MTS Examination',
    audience: 'For Gramin Dak Sevaks (GDS)',
    details: 'Post Office Guide Part I, Postal Manual Vol. V, General Awareness & Basic Arithmetic (50 Qs • 60 Mins).',
    freeSummary: 'Free demo classes, syllabus explorer & sample notes',
    paidSummary: 'Pro ₹99/mo: Unlimited topic MCQs, mock tests & exam history (MTS + Postman)',
  },
  {
    id: 'POSTMAN',
    name: 'Postman / Mail Guard',
    audience: 'For GDS & MTS employees',
    details: 'Paper I, Paper II & Paper III covering Postal Knowledge, Local Language & Data Entry.',
    freeSummary: 'Free demo classes, syllabus explorer & sample notes',
    paidSummary: 'Pro ₹99/mo: Unlimited topic MCQs, mock tests & exam history (MTS + Postman)',
  },
  {
    id: 'PA',
    name: 'Postal Assistant / Sorting Assistant',
    audience: 'For Postman, Mail Guard, MTS & GDS',
    details: 'Complete PA/SA departmental syllabus, PO Guides, SB/PLI/RPLI, Reasoning & Arithmetic.',
    freeSummary: 'Free demo classes & syllabus guide',
    paidSummary: 'Pro ₹199/mo: Full PA/SA, Postman & MTS practice and mock tests',
  },
  {
    id: 'IP',
    name: 'Inspector Posts (IP)',
    audience: 'For eligible departmental candidates',
    details: 'Structured syllabus coverage for Inspector Posts competitive examination.',
    freeSummary: 'Currently open for free access while structured plans are being finalised',
    paidSummary: 'Full syllabus access enabled for registered IP candidates',
  },
];

const FAQS = [
  {
    q: 'Which languages are supported on Anjalkaran Academy?',
    a: 'You can learn in English, Tamil (தமிழ்), and Hindi (हिन्दी). You can switch your preferred language anytime from the top bar or inside any topic.',
  },
  {
    q: 'What is included for free before upgrading?',
    a: 'You can browse the full syllabus, watch free demonstration video classes, read available free study guides, and explore the platform before choosing any paid plan.',
  },
  {
    q: 'How does the subscription work?',
    a: 'Existing Pro plans start at ₹99 per month for MTS and Postman/Mail Guard, and ₹199 per month for PA/SA. Your membership status and exact validity date are always visible on your dashboard.',
  },
  {
    q: 'Is Anjalkaran Academy affiliated with India Post?',
    a: 'No. Anjalkaran Academy is an independent educational platform built to help Department of Posts employees prepare for departmental examinations.',
  },
];

export default function Home() {
  const [lang, setLang] = useState<LandingLang>('en');
  const [showDemoVideo, setShowDemoVideo] = useState(false);
  const t = COPY[lang];

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-1.5 sm:gap-2">
          <Link href="/" aria-label="Anjalkaran Academy Home" className="shrink-0">
            <Logo height={34} width={122} className="sm:hidden" />
            <Logo height={40} width={148} className="hidden sm:block" />
          </Link>

          <nav className="hidden md:flex items-center gap-4 text-sm font-semibold text-slate-600">
            <Link href="/" className="text-[#0F172A] hover:text-[#D62927]">Home</Link>
            <Link href="#courses" className="hover:text-[#D62927]">Courses</Link>
            <Link href="/bookstore" className="text-[#D62927] hover:underline">Bookstore</Link>
            <Link href="#features" className="hover:text-[#D62927]">About</Link>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            {/* Language Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-[#F8FAFC] shrink-0" role="group" aria-label="Choose language">
              {([
                { id: 'en', label: 'EN' },
                { id: 'ta', label: 'தமிழ்' },
                { id: 'hi', label: 'हिन्दी' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLang(item.id)}
                  className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md min-h-[34px] transition-colors ${
                    lang === item.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <Button asChild variant="ghost" size="sm" className="min-h-[40px] px-2 sm:px-3 text-xs sm:text-sm font-semibold text-[#0F172A] shrink-0">
              <Link href="/auth/login">{t.login}</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex min-h-[40px] px-4 bg-[#D62927] hover:bg-[#b8201e] text-white font-semibold rounded-lg shrink-0">
              <Link href="/auth/register">{t.register}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Compact Hero Section (brings Examination Selection higher on mobile) */}
        <section className="bg-white border-b border-slate-200 py-6 sm:py-9">
          <div className="max-w-5xl mx-auto px-4 space-y-4 text-center">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FCE8E9] text-[#D62927] text-xs font-bold">
              {t.badge}
            </p>

            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#0F172A] max-w-3xl mx-auto leading-tight">
              {t.headline}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
              {t.subheadline}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1 max-w-md sm:max-w-none mx-auto">
              <Button
                size="lg"
                onClick={() => {
                  setShowDemoVideo(true);
                  document.getElementById('free-demo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="min-h-[48px] px-6 bg-[#D62927] hover:bg-[#b8201e] text-white text-base font-semibold rounded-xl"
              >
                <PlayCircle className="h-5 w-5 mr-2" />
                {t.primaryCta}
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="min-h-[48px] px-6 border-slate-300 text-[#0F172A] hover:bg-slate-50 text-base font-semibold rounded-xl"
              >
                <Link href="#courses">{t.secondaryCta}</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Current Launch Status Strip */}
        <section className="py-5 bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-1">
              <span className="inline-block font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                Registration Open
              </span>
              <p className="font-bold text-sm text-[#0F172A]">Test Batch (MTS, Postman/MG, PA/SA)</p>
              <p className="text-slate-600">90-day Topic, Syllabus, Daily, Weekly, Mock Tests &amp; PYQs.</p>
            </div>
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-1">
              <span className="inline-block font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 uppercase">
                Registration Opening Soon
              </span>
              <p className="font-bold text-sm text-[#0F172A]">Complete Course</p>
              <p className="text-slate-600">Video Masterclasses, Study PDFs &amp; All Tests until exam cycle.</p>
            </div>
            <Link
              href="/book-request"
              className="p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-1 hover:border-[#D62927] transition-colors block"
            >
              <span className="inline-block font-bold px-2 py-0.5 rounded-full bg-[#FCE8E9] text-[#D62927] uppercase">
                Register Your Interest
              </span>
              <p className="font-bold text-sm text-[#0F172A]">Printed Books (Coming Soon)</p>
              <p className="text-slate-600">Free registration for MTS, Postman/MG &amp; PA/SA printed books →</p>
            </Link>
          </div>
        </section>

        {/* Supported Examinations */}
        <section id="courses" className="py-7 sm:py-10 scroll-mt-20">
          <div className="max-w-5xl mx-auto px-4 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{t.coursesTitle}</h2>
              <p className="text-sm text-slate-600">
                {t.coursesSub}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {COURSES.map((course) => (
                <div
                  key={course.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-[#0F172A]">{course.name}</h3>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#FCE8E9] text-[#D62927]">
                        {course.id}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-500">{course.audience}</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{course.details}</p>

                    <div className="pt-2 space-y-1.5 text-xs text-slate-600 border-t border-slate-100">
                      <p className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0 mt-0.5" />
                        <span>{course.freeSummary}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#D62927] shrink-0 mt-0.5" />
                        <span>{course.paidSummary}</span>
                      </p>
                    </div>
                  </div>

                  <Button asChild variant="outline" className="w-full min-h-[44px] rounded-xl font-semibold">
                    <Link href="/auth/register">
                      Start {course.id} Free
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Free Demonstration Class */}
        <section id="free-demo" className="py-8 bg-white border-y border-slate-200 scroll-mt-20">
          <div className="max-w-5xl mx-auto px-4 space-y-4">
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{t.demoTitle}</h2>
              <p className="text-sm text-slate-600">
                {t.demoSub}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 grid md:grid-cols-12 gap-5 items-center">
              {/* Academy Demonstration Thumbnail */}
              <div className="md:col-span-5">
                <a
                  href={OFFICIAL_YOUTUBE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block relative aspect-video w-full rounded-xl overflow-hidden bg-gradient-to-br from-[#0F172A] via-slate-900 to-[#1e293b] p-4 flex flex-col justify-between text-white border border-slate-800 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#15803D] text-white uppercase">
                      Free Demo
                    </span>
                    <span className="text-[10px] font-bold tracking-wider text-slate-300">
                      ANJALKARAN ACADEMY
                    </span>
                  </div>
                  <div className="flex items-center justify-center">
                    <div className="h-12 w-12 rounded-full bg-[#D62927] text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                      <PlayCircle className="h-6 w-6" />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#E8B529]">PO Guide Part I • Tamil &amp; English</p>
                    <p className="text-sm font-bold leading-snug">Organisation of Department of Posts</p>
                  </div>
                </a>
              </div>

              <div className="md:col-span-7 space-y-2.5">
                <span className="text-xs font-bold uppercase text-[#15803D] bg-emerald-50 px-2.5 py-1 rounded">
                  Free Demo • PO Guide Part I
                </span>
                <h3 className="text-lg font-bold text-[#0F172A]">
                  Organizational Structure &amp; Post Office Savings Schemes
                </h3>
                <p className="text-sm text-slate-600">
                  Watch our public YouTube demonstration classes or register for free to access all 6 free starter video classes inside your dashboard.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Button asChild className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
                    <Link href="/auth/register">{t.createFreeAccount}</Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-[44px] rounded-xl font-semibold">
                    <a href={OFFICIAL_YOUTUBE_URL} target="_blank" rel="noopener noreferrer">
                      <Youtube className="h-4 w-4 mr-2 text-[#D62927]" />
                      {t.watchYoutube}
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Platform Features */}
        <section className="py-8 sm:py-12">
          <div className="max-w-5xl mx-auto px-4 space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{t.featuresTitle}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Smartphone,
                  title: 'Mobile-First Simplicity',
                  desc: 'Clean screens with large tap targets so you can study comfortably during work breaks.',
                },
                {
                  icon: Languages,
                  title: 'English, Tamil & Hindi',
                  desc: 'Learn concepts and practise questions in your preferred language with official postal terms preserved.',
                },
                {
                  icon: BookOpen,
                  title: 'Topic-Wise Integrated Hub',
                  desc: 'Video classes, revision notes, and practice MCQs together for every syllabus topic.',
                },
                {
                  icon: Clock,
                  title: 'Daily 15-Minute Challenge',
                  desc: 'Short structured daily sessions designed for busy GDS, MTS, and Postman schedules.',
                },
                {
                  icon: Scale,
                  title: 'Latest Amendment Centre',
                  desc: 'Stay updated with clear Old Rule vs New Rule comparisons for departmental orders.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Transparent Plans',
                  desc: 'Clear Free and Pro options with verified Razorpay payments and no hidden charges.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="p-5 rounded-xl bg-white border border-slate-200 space-y-2">
                    <div className="h-10 w-10 rounded-lg bg-[#FCE8E9] text-[#D62927] flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">{feat.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section id="faq" className="py-10 bg-white border-t border-slate-200">
          <div className="max-w-5xl mx-auto px-4 space-y-5">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-[#D62927]" />
              <h2 className="text-2xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {FAQS.map((item) => (
                <div key={item.q} className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                  <h3 className="text-base font-semibold text-[#0F172A]">{item.q}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer with WhatsApp Support & Legal Links */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-5xl mx-auto px-4 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0F172A]">ANJALKARAN ACADEMY</p>
              <p className="text-xs text-slate-600">
                © {new Date().getFullYear()} Anjalkaran Academy. All rights reserved.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#15803D] hover:underline"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Support
              </a>
              <a
                href={OFFICIAL_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#D62927] hover:underline"
              >
                <Youtube className="h-4 w-4" />
                YouTube Channel
              </a>
              <Link href="/support" className="text-slate-600 hover:text-[#0F172A]">
                Support
              </Link>
              <Link href="/privacy" className="text-slate-600 hover:text-[#0F172A]">
                Privacy Policy
              </Link>
            </div>
          </div>

          <GovernmentDisclaimer />
        </div>
      </footer>
    </div>
  );
}
