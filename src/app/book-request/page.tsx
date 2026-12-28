"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Loader2, BellRing, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  INTEREST_BOOK_TYPES,
  INTEREST_EXAMS,
  type BookInterestChoice,
  type BookInterestKey,
  type InterestExamCode,
} from '@/lib/bookstore/interest-catalog';

type Lang = 'en' | 'ta' | 'hi';

const RADIO_OPTIONS: Array<{ value: BookInterestChoice; label: string }> = [
  { value: 'English', label: 'English' },
  { value: 'Tamil', label: 'Tamil (தமிழ்)' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
  { value: 'NOT_INTERESTED', label: 'Not Interested' },
];

const COPY: Record<
  Lang,
  {
    badge: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    mobileLabel: string;
    mobilePlaceholder: string;
    examsLabel: string;
    examsHint: string;
    booksSectionTitle: string;
    booksSectionHint: string;
    consentLabel: string;
    privacyNotice: string;
    submit: string;
    submitting: string;
    freeNote: string;
    confirmTitle: string;
    confirmP1: string;
    confirmP2: string;
    confirmP3: string;
    registerAnother: string;
    backHome: string;
  }
> = {
  en: {
    badge: 'ANJALKARAN ACADEMY • PRINTED BOOKS',
    title: 'Printed Book Interest Registration',
    subtitle:
      'Select your examination(s) and choose your preferred language (or Not Interested) for each individual book.',
    nameLabel: 'Full Name *',
    namePlaceholder: 'Enter your full name',
    mobileLabel: '10-Digit Indian Mobile / WhatsApp Number *',
    mobilePlaceholder: 'e.g. 9876543210',
    examsLabel: '1. Select Examination(s) *',
    examsHint: 'You may select one, two, or all three examinations.',
    booksSectionTitle: '2. Select Preference for Each Book *',
    booksSectionHint: 'Please select one option for every book in your chosen examination(s).',
    consentLabel:
      'I consent to receive book availability updates from Anjalkaran Academy on my mobile / WhatsApp number.',
    privacyNotice:
      'Privacy Notice: Your name and mobile number are used solely to estimate printing demand and notify you when your selected books are available. We never publish or share your contact details.',
    submit: 'Register Interest',
    submitting: 'Submitting...',
    freeNote: 'No login, email, delivery address, or payment is required.',
    confirmTitle: 'Interest Registered Successfully',
    confirmP1: 'Thank you for registering your interest in Anjalkaran examination preparation books.',
    confirmP2: 'We will notify you when your selected printed books are available for purchase.',
    confirmP3: 'Registration is free and does not create a purchase obligation.',
    registerAnother: 'Update / Add Another Examination',
    backHome: 'Back to Anjalkaran Home',
  },
  ta: {
    badge: 'அஞ்சல்காரன் அகாடமி • அச்சிடப்பட்ட புத்தகங்கள்',
    title: 'அச்சிடப்பட்ட புத்தக விருப்பப் பதிவு',
    subtitle:
      'உங்கள் தேர்வு(களை)த் தேர்ந்தெடுத்து, ஒவ்வொரு புத்தகத்திற்கும் தேவையான மொழி (அல்லது விருப்பமில்லை) என்பதைத் தனியாகத் தேர்ந்தெடுக்கவும்.',
    nameLabel: 'முழுப் பெயர் *',
    namePlaceholder: 'உங்கள் முழுப் பெயரை உள்ளிடவும்',
    mobileLabel: '10 இலக்க மொபைல் / WhatsApp எண் *',
    mobilePlaceholder: 'எ.கா. 9876543210',
    examsLabel: '1. தேர்வு(களை)த் தேர்ந்தெடுக்கவும் *',
    examsHint: 'ஒன்று, இரண்டு அல்லது மூன்று தேர்வுகளையும் தேர்ந்தெடுக்கலாம்.',
    booksSectionTitle: '2. ஒவ்வொரு புத்தகத்திற்கும் விருப்பத்தைத் தேர்ந்தெடுக்கவும் *',
    booksSectionHint: 'தேர்ந்தெடுத்த தேர்வின் அனைத்துப் புத்தகங்களுக்கும் ஒரு விருப்பத்தைத் தேர்ந்தெடுக்கவும்.',
    consentLabel:
      'புத்தகங்கள் கிடைக்கும் தகவலை என் மொபைல் / WhatsApp எண்ணில் பெற சம்மதிக்கிறேன்.',
    privacyNotice:
      'தனியுரிமை அறிவிப்பு: உங்கள் பெயர் மற்றும் மொபைல் எண் அச்சிடும் தேவையைக் கணக்கிடவும், புத்தகங்கள் கிடைக்கும்போது தகவல் தெரிவிக்கவும் மட்டுமே பயன்படுத்தப்படும்.',
    submit: 'விருப்பத்தைப் பதிவு செய்க',
    submitting: 'சமர்ப்பிக்கிறது...',
    freeNote: 'உள்நுழைவு, மின்னஞ்சல், முகவரி அல்லது கட்டணம் தேவையில்லை.',
    confirmTitle: 'விருப்பம் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது',
    confirmP1: 'அஞ்சல்காரன் தேர்வுத் தயாரிப்புப் புத்தகங்களில் உங்கள் ஆர்வத்தைப் பதிவு செய்தமைக்கு நன்றி.',
    confirmP2: 'நீங்கள் தேர்ந்தெடுத்த அச்சிடப்பட்ட புத்தகங்கள் வாங்கக் கிடைக்கும்போது நாங்கள் உங்களுக்குத் தெரிவிப்போம்.',
    confirmP3: 'இந்தப் பதிவு முற்றிலும் இலவசம் மற்றும் வாங்குவதற்கான கட்டாயத்தை ஏற்படுத்தாது.',
    registerAnother: 'மேலும் தேர்வு / புத்தகம் சேர்க்க',
    backHome: 'முகப்புப் பக்கத்திற்குச் செல்ல',
  },
  hi: {
    badge: 'अंजलकरन अकादमी • मुद्रित पुस्तकें',
    title: 'मुद्रित पुस्तक रुचि पंजीकरण',
    subtitle:
      'अपनी परीक्षा(एँ) चुनें और प्रत्येक पुस्तक के लिए अपनी पसंदीदा भाषा (या रुचि नहीं) अलग-अलग चुनें।',
    nameLabel: 'पूरा नाम *',
    namePlaceholder: 'अपना पूरा नाम दर्ज करें',
    mobileLabel: '10-अंकीय भारतीय मोबाइल / WhatsApp नंबर *',
    mobilePlaceholder: 'उदा. 9876543210',
    examsLabel: '1. परीक्षा चुनें *',
    examsHint: 'आप एक, दो या तीनों परीक्षाएँ चुन सकते हैं।',
    booksSectionTitle: '2. प्रत्येक पुस्तक के लिए विकल्प चुनें *',
    booksSectionHint: 'कृपया चुनी गई परीक्षा की प्रत्येक पुस्तक के लिए एक विकल्प चुनें।',
    consentLabel:
      'मैं अपने मोबाइल / WhatsApp नंबर पर पुस्तक उपलब्धता की सूचना प्राप्त करने की सहमति देता/देती हूँ।',
    privacyNotice:
      'गोपनीयता सूचना: आपका नाम और मोबाइल नंबर केवल मुद्रण मांग का अनुमान लगाने और पुस्तक उपलब्ध होने पर सूचित करने के लिए उपयोग किया जाएगा।',
    submit: 'रुचि पंजीकृत करें',
    submitting: 'जमा हो रहा है...',
    freeNote: 'लॉगिन, ईमेल, पता या भुगतान की आवश्यकता नहीं है।',
    confirmTitle: 'रुचि सफलतापूर्वक पंजीकृत हो गई',
    confirmP1: 'अंजलकरन परीक्षा तैयारी पुस्तकों में रुचि पंजीकृत करने के लिए धन्यवाद।',
    confirmP2: 'आपकी चुनी हुई मुद्रित पुस्तकें खरीद के लिए उपलब्ध होने पर हम आपको सूचित करेंगे।',
    confirmP3: 'पंजीकरण निःशुल्क है और इससे खरीद की कोई बाध्यता नहीं होती।',
    registerAnother: 'अन्य परीक्षा / पुस्तक जोड़ें',
    backHome: 'मुख्य पृष्ठ पर लौटें',
  },
};

export default function BookRequestPage() {
  const { toast } = useToast();
  const [lang, setLang] = useState<Lang>('en');
  const t = COPY[lang];

  const [campaigns, setCampaigns] = useState<Record<InterestExamCode, boolean>>({
    MTS: true,
    POSTMAN: true,
    PA: true,
  });
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [selectedExams, setSelectedExams] = useState<InterestExamCode[]>([]);
  const [bookResponses, setBookResponses] = useState<Partial<Record<BookInterestKey, BookInterestChoice>>>({});
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<Partial<Record<BookInterestKey, BookInterestChoice>> | null>(null);

  useEffect(() => {
    fetch('/api/book-request')
      .then((r) => r.json())
      .then((d) => {
        if (d?.campaigns) setCampaigns(d.campaigns);
      })
      .catch(() => {});
  }, []);

  const toggleExam = (code: InterestExamCode) => {
    setSelectedExams((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const setBookChoice = (key: BookInterestKey, choice: BookInterestChoice) => {
    setBookResponses((prev) => ({ ...prev, [key]: choice }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      toast({ title: 'Name Required', description: 'Please enter your full name.', variant: 'destructive' });
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      toast({ title: 'Valid Mobile Required', description: 'Enter a 10-digit Indian mobile / WhatsApp number.', variant: 'destructive' });
      return;
    }
    if (selectedExams.length === 0) {
      toast({ title: 'Select Examination', description: 'Choose at least one examination.', variant: 'destructive' });
      return;
    }

    for (const exam of selectedExams) {
      for (const bt of INTEREST_BOOK_TYPES) {
        const key = `${exam}_${bt.code}` as BookInterestKey;
        if (!bookResponses[key]) {
          toast({
            title: 'Response Required for Every Book',
            description: `Please select a language or "Not Interested" for ${exam} — ${bt.label}.`,
            variant: 'destructive',
          });
          return;
        }
      }
    }

    if (!consent) {
      toast({ title: 'Consent Required', description: 'Please tick the availability update consent box.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const payloadResponses: Partial<Record<BookInterestKey, BookInterestChoice>> = {};
      for (const exam of selectedExams) {
        for (const bt of INTEREST_BOOK_TYPES) {
          const key = `${exam}_${bt.code}` as BookInterestKey;
          payloadResponses[key] = bookResponses[key];
        }
      }

      const res = await fetch('/api/book-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          mobile: cleanMobile,
          selectedExams,
          bookResponses: payloadResponses,
          consent: true,
          website: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }
      setSubmittedResult(data.bookResponses || payloadResponses);
    } catch (err: any) {
      toast({ title: 'Unable to Register', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const allDisabled = !campaigns.MTS && !campaigns.POSTMAN && !campaigns.PA;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="shrink-0">
            <Logo height={34} width={128} />
          </Link>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-[#F8FAFC]">
            {(['en', 'ta', 'hi'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  'px-2.5 py-1 text-xs font-semibold rounded-md transition-colors',
                  lang === l ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                )}
              >
                {l === 'en' ? 'EN' : l === 'ta' ? 'தமிழ்' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8">
        {submittedResult ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm">
            <div className="h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-extrabold text-[#0F172A]">{t.confirmTitle}</h1>
            <div className="space-y-2 text-sm text-slate-700">
              <p>{t.confirmP1}</p>
              <p>{t.confirmP2}</p>
              <p className="font-semibold text-[#0F172A]">{t.confirmP3}</p>
            </div>
            <div className="text-left bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs">
              {Object.entries(submittedResult).map(([k, val]) => (
                <div key={k} className="flex justify-between gap-2">
                  <span className="font-semibold text-slate-700">{k.replace('_', ' — ')}</span>
                  <span className={val === 'NOT_INTERESTED' ? 'text-slate-500' : 'font-bold text-emerald-700'}>
                    {val === 'NOT_INTERESTED' ? 'Not Interested' : val}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-4">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setSubmittedResult(null)}>
                {t.registerAnother}
              </Button>
              <Button asChild className="flex-1 rounded-xl bg-[#0F172A] text-white">
                <Link href="/">{t.backHome}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D62927]">
                <BellRing className="h-3.5 w-3.5" /> {t.badge}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">{t.title}</h1>
              <p className="text-sm text-slate-600">{t.subtitle}</p>
            </div>

            {allDisabled ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
                Book interest registration is currently paused by the administrator. Please check back later.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#0F172A]">{t.nameLabel}</label>
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className="h-11"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-[#0F172A]">{t.mobileLabel}</label>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      maxLength={13}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder={t.mobilePlaceholder}
                      className="h-11"
                      required
                    />
                  </div>
                </div>

                {/* Examination Multi-Selection */}
                <div className="space-y-2">
                  <div>
                    <label className="text-sm font-semibold text-[#0F172A]">{t.examsLabel}</label>
                    <p className="text-xs text-slate-500">{t.examsHint}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {INTEREST_EXAMS.map((ex) => {
                      if (!campaigns[ex.code]) return null;
                      const checked = selectedExams.includes(ex.code);
                      return (
                        <label
                          key={ex.code}
                          className={cn(
                            'flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors',
                            checked ? 'border-[#D62927] bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleExam(ex.code)}
                            className="h-4 w-4 accent-[#D62927]"
                          />
                          <span className="font-bold text-sm text-[#0F172A]">{ex.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Per-Book Independent Radio Matrix for Selected Examinations */}
                {selectedExams.length > 0 && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-semibold text-[#0F172A]">{t.booksSectionTitle}</label>
                      <p className="text-xs text-slate-500">{t.booksSectionHint}</p>
                    </div>

                    {INTEREST_EXAMS.filter((ex) => selectedExams.includes(ex.code)).map((ex) => (
                      <div key={ex.code} className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/60">
                        <h3 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
                          <BookOpen className="h-4 w-4 text-[#D62927]" /> {ex.label} — Printed Books
                        </h3>
                        <div className="space-y-3">
                          {INTEREST_BOOK_TYPES.map((bt) => {
                            const key = `${ex.code}_${bt.code}` as BookInterestKey;
                            const currentVal = bookResponses[key];
                            return (
                              <div key={key} className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                                <p className="text-xs font-bold text-[#0F172A]">{bt.label} *</p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                  {RADIO_OPTIONS.map((opt) => (
                                    <label
                                      key={opt.value}
                                      className={cn(
                                        'flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors',
                                        currentVal === opt.value
                                          ? opt.value === 'NOT_INTERESTED'
                                            ? 'border-slate-500 bg-slate-100 font-semibold'
                                            : 'border-[#D62927] bg-red-50/50 font-semibold text-[#0F172A]'
                                          : 'border-slate-200 hover:bg-slate-50'
                                      )}
                                    >
                                      <input
                                        type="radio"
                                        name={key}
                                        value={opt.value}
                                        checked={currentVal === opt.value}
                                        onChange={() => setBookChoice(key, opt.value)}
                                        className="accent-[#D62927]"
                                      />
                                      <span>{opt.label}</span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#D62927]"
                    required
                  />
                  <span>{t.consentLabel}</span>
                </label>

                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  {(t as any).privacyNotice}
                </p>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] bg-[#D62927] hover:bg-[#b8201e] text-white font-bold rounded-xl text-base"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  {submitting ? t.submitting : t.submit}
                </Button>

                <p className="text-xs text-center text-slate-500">{t.freeNote}</p>
              </form>
            )}
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-xs text-slate-500">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-[#0F172A]">
          <ArrowLeft className="h-3.5 w-3.5" /> Anjalkaran Academy
        </Link>
      </footer>
    </div>
  );
}
