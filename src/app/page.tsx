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
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    login: string;
    register: string;
  }
> = {
  en: {
    headline: 'Prepare for Your Postal Promotion Examination',
    subheadline:
      'Learn concepts, practise questions and improve your performance with exam-focused classes in Tamil, Hindi and English.',
    primaryCta: 'Watch Free Class',
    secondaryCta: 'Explore Courses',
    login: 'Login',
    register: 'Register Free',
  },
  ta: {
    headline: 'உங்கள் அஞ்சல் துறை பதவி உயர்வு தேர்வுக்கு தயாராகுங்கள்',
    subheadline:
      'தமிழ், இந்தி மற்றும் ஆங்கிலத்தில் பாட வகுப்புகள், குறிப்புகள் மற்றும் மாதிரித் தேர்வுகளுடன் எளிதாகப் படியுங்கள்.',
    primaryCta: 'இலவச வகுப்பு பார்க்க',
    secondaryCta: 'பாடப்பிரிவுகள்',
    login: 'உள்நுழைக',
    register: 'இலவச பதிவு',
  },
  hi: {
    headline: 'अपनी डाक विभाग पदोन्नति परीक्षा की तैयारी करें',
    subheadline:
      'तमिल, हिंदी और अंग्रेज़ी में परीक्षा-केंद्रित कक्षाओं, नोट्स और अभ्यास प्रश्नों के साथ तैयारी करें।',
    primaryCta: 'निःशुल्क क्लास देखें',
    secondaryCta: 'कोर्स देखें',
    login: 'लॉगिन',
    register: 'निःशुल्क पंजीकरण',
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
            <Logo height={28} width={96} className="sm:hidden" />
            <Logo height={34} width={126} className="hidden sm:block" />
          </Link>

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
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200 py-10 sm:py-14">
          <div className="max-w-5xl mx-auto px-4 space-y-6 text-center">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FCE8E9] text-[#D62927] text-xs font-bold uppercase tracking-wide">
              ANJALKARAN ACADEMY • DEPARTMENT OF POSTS EXAMS
            </p>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0F172A] max-w-3xl mx-auto leading-tight">
              {t.headline}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
              {t.subheadline}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 max-w-md sm:max-w-none mx-auto">
              <Button
                size="lg"
                onClick={() => {
                  setShowDemoVideo(true);
                  document.getElementById('free-demo')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="min-h-[50px] px-7 bg-[#D62927] hover:bg-[#b8201e] text-white text-base font-semibold rounded-xl"
              >
                <PlayCircle className="h-5 w-5 mr-2" />
                {t.primaryCta}
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="min-h-[50px] px-7 border-slate-300 text-[#0F172A] hover:bg-slate-50 text-base font-semibold rounded-xl"
              >
                <Link href="#courses">{t.secondaryCta}</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Supported Examinations */}
        <section id="courses" className="py-10 sm:py-14 scroll-mt-20">
          <div className="max-w-5xl mx-auto px-4 space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-[#0F172A]">Supported Examinations</h2>
              <p className="text-sm sm:text-base text-slate-600">
                Choose your departmental promotion track with syllabus-mapped topics, notes, and tests.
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
        <section id="free-demo" className="py-10 bg-white border-y border-slate-200 scroll-mt-20">
          <div className="max-w-5xl mx-auto px-4 space-y-5">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-[#0F172A]">Free Demonstration Class</h2>
              <p className="text-sm sm:text-base text-slate-600">
                Experience how Anjalkaran Academy teaches postal rules simply before you register.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 flex flex-col md:flex-row items-center justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <span className="text-xs font-bold uppercase text-[#15803D] bg-emerald-50 px-2.5 py-1 rounded">
                  Free Demo • PO Guide Part I
                </span>
                <h3 className="text-lg font-bold text-[#0F172A]">
                  Organizational Structure & Post Office Savings Schemes
                </h3>
                <p className="text-sm text-slate-600">
                  Watch our public YouTube demonstration classes or register for free to access all 6 free starter video classes inside your dashboard.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button asChild className="min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
                    <Link href="/auth/register">Create Free Account</Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-[44px] rounded-xl font-semibold">
                    <a href={OFFICIAL_YOUTUBE_URL} target="_blank" rel="noopener noreferrer">
                      <Youtube className="h-4 w-4 mr-2 text-[#D62927]" />
                      Watch on Official YouTube
                    </a>
                  </Button>
                </div>
              </div>
              {showDemoVideo && (
                <div className="w-full md:w-80 p-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                  <p className="font-semibold text-[#0F172A] mb-1">6 Free Classes Inside Dashboard</p>
                  <ul className="list-disc pl-5 space-y-1 text-xs">
                    <li>Payment of Postage</li>
                    <li>Types of Post Offices and Business Hours</li>
                    <li>Organizational Structure of Department of Posts</li>
                    <li>Post Office Savings Scheme — SSA, TD, KVP, NSC</li>
                    <li>Post Office Savings Schemes — RD, MIS, SCSS &amp; PPF</li>
                    <li>Post Office Savings Scheme — SB</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Platform Features */}
        <section className="py-10 sm:py-14">
          <div className="max-w-5xl mx-auto px-4 space-y-6">
            <h2 className="text-2xl font-bold text-[#0F172A]">Built for Working Postal Employees</h2>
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
