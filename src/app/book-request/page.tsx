"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Loader2, BellRing, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type Lang = 'en' | 'ta' | 'hi';
type BookCode = 'MTS' | 'POSTMAN' | 'PA';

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
    booksLabel: string;
    booksHint: string;
    consentLabel: string;
    submit: string;
    submitting: string;
    freeNote: string;
    confirmTitle: string;
    confirmP1: string;
    confirmP2: string;
    confirmP3: string;
    registerAnother: string;
    backHome: string;
    books: Record<BookCode, { label: string; desc: string }>;
  }
> = {
  en: {
    badge: 'ANJALKARAN ACADEMY • PRINTED BOOKS',
    title: 'Printed Book Interest Registration',
    subtitle:
      'Register your interest to be notified as soon as Anjalkaran printed departmental examination books are ready.',
    nameLabel: 'Full Name *',
    namePlaceholder: 'Enter your full name',
    mobileLabel: '10-Digit Indian Mobile / WhatsApp Number *',
    mobilePlaceholder: 'e.g. 9876543210',
    booksLabel: 'Select Required Examination Books *',
    booksHint: 'You may select one, two, or all three books.',
    consentLabel:
      'I consent to receive book availability updates from Anjalkaran Academy on my mobile / WhatsApp number.',
    submit: 'Register Interest (Free)',
    submitting: 'Submitting...',
    freeNote: 'No login, email, delivery address, or payment is required.',
    confirmTitle: 'Interest Registered Successfully',
    confirmP1: 'Thank you for registering your interest in Anjalkaran examination preparation books.',
    confirmP2: 'We will notify you when your selected printed books are available for purchase.',
    confirmP3: 'Registration is free and does not create a purchase obligation.',
    registerAnother: 'Update / Add Another Book',
    backHome: 'Back to Anjalkaran Home',
    books: {
      MTS: { label: 'GDS to MTS', desc: 'Printed preparation book for GDS to MTS departmental examination' },
      POSTMAN: { label: 'Postman / Mail Guard', desc: 'Printed preparation book for Postman & Mail Guard examination' },
      PA: { label: 'Postal Assistant / Sorting Assistant', desc: 'Printed preparation book for PA / SA departmental examination' },
    },
  },
  ta: {
    badge: 'அஞ்சல்காரன் அகாடமி • அச்சிடப்பட்ட புத்தகங்கள்',
    title: 'அச்சிடப்பட்ட புத்தக விருப்பப் பதிவு',
    subtitle:
      'அஞ்சல்காரன் அச்சிடப்பட்ட துறைத் தேர்வுப் புத்தகங்கள் வெளியிடப்படும்போது உடனடித் தகவல் பெற பதிவு செய்யுங்கள்.',
    nameLabel: 'முழுப் பெயர் *',
    namePlaceholder: 'உங்கள் முழுப் பெயரை உள்ளிடவும்',
    mobileLabel: '10 இலக்க மொபைல் / WhatsApp எண் *',
    mobilePlaceholder: 'எ.கா. 9876543210',
    booksLabel: 'தேவையான தேர்வுப் புத்தகங்களைத் தேர்ந்தெடுக்கவும் *',
    booksHint: 'ஒன்று, இரண்டு அல்லது மூன்று புத்தகங்களையும் தேர்ந்தெடுக்கலாம்.',
    consentLabel:
      'புத்தகங்கள் கிடைக்கும் தகவலை என் மொபைல் / WhatsApp எண்ணில் பெற சம்மதிக்கிறேன்.',
    submit: 'இலவசமாகப் பதிவு செய்க',
    submitting: 'சமர்ப்பிக்கிறது...',
    freeNote: 'உள்நுழைவு, மின்னஞ்சல், முகவரி அல்லது கட்டணம் தேவையில்லை.',
    confirmTitle: 'விருப்பம் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது',
    confirmP1: 'அஞ்சல்காரன் தேர்வுத் தயாரிப்புப் புத்தகங்களில் உங்கள் ஆர்வத்தைப் பதிவு செய்தமைக்கு நன்றி.',
    confirmP2: 'நீங்கள் தேர்ந்தெடுத்த அச்சிடப்பட்ட புத்தகங்கள் வாங்கக் கிடைக்கும்போது நாங்கள் உங்களுக்குத் தெரிவிப்போம்.',
    confirmP3: 'இந்தப் பதிவு முற்றிலும் இலவசம் மற்றும் வாங்குவதற்கான கட்டாயத்தை ஏற்படுத்தாது.',
    registerAnother: 'மேலும் புத்தகம் சேர்க்க / புதுப்பிக்க',
    backHome: 'முகப்புப் பக்கத்திற்குச் செல்ல',
    books: {
      MTS: { label: 'GDS to MTS', desc: 'GDS முதல் MTS துறைத் தேர்வுக்கான அச்சிடப்பட்ட புத்தகம்' },
      POSTMAN: { label: 'Postman / Mail Guard', desc: 'Postman & Mail Guard தேர்வுக்கான அச்சிடப்பட்ட புத்தகம்' },
      PA: { label: 'Postal Assistant / Sorting Assistant', desc: 'PA / SA துறைத் தேர்வுக்கான அச்சிடப்பட்ட புத்தகம்' },
    },
  },
  hi: {
    badge: 'अंजलकरन अकादमी • मुद्रित पुस्तकें',
    title: 'मुद्रित पुस्तक रुचि पंजीकरण',
    subtitle:
      'अंजलकरन विभागीय परीक्षा मुद्रित पुस्तकें उपलब्ध होते ही सूचना पाने के लिए अपनी रुचि पंजीकृत करें।',
    nameLabel: 'पूरा नाम *',
    namePlaceholder: 'अपना पूरा नाम दर्ज करें',
    mobileLabel: '10-अंकीय भारतीय मोबाइल / WhatsApp नंबर *',
    mobilePlaceholder: 'उदा. 9876543210',
    booksLabel: 'आवश्यक परीक्षा पुस्तकें चुनें *',
    booksHint: 'आप एक, दो या तीनों पुस्तकें चुन सकते हैं।',
    consentLabel:
      'मैं अपने मोबाइल / WhatsApp नंबर पर पुस्तक उपलब्धता की सूचना प्राप्त करने की सहमति देता/देती हूँ।',
    submit: 'निःशुल्क पंजीकरण करें',
    submitting: 'जमा हो रहा है...',
    freeNote: 'लॉगिन, ईमेल, पता या भुगतान की आवश्यकता नहीं है।',
    confirmTitle: 'रुचि सफलतापूर्वक पंजीकृत हो गई',
    confirmP1: 'अंजलकरन परीक्षा तैयारी पुस्तकों में रुचि पंजीकृत करने के लिए धन्यवाद।',
    confirmP2: 'आपकी चुनी हुई मुद्रित पुस्तकें खरीद के लिए उपलब्ध होने पर हम आपको सूचित करेंगे।',
    confirmP3: 'पंजीकरण निःशुल्क है और इससे खरीद की कोई बाध्यता नहीं होती।',
    registerAnother: 'अन्य पुस्तक जोड़ें / अपडेट करें',
    backHome: 'मुख्य पृष्ठ पर लौटें',
    books: {
      MTS: { label: 'GDS to MTS', desc: 'GDS से MTS विभागीय परीक्षा के लिए मुद्रित तैयारी पुस्तक' },
      POSTMAN: { label: 'Postman / Mail Guard', desc: 'Postman और Mail Guard परीक्षा के लिए मुद्रित तैयारी पुस्तक' },
      PA: { label: 'Postal Assistant / Sorting Assistant', desc: 'PA / SA विभागीय परीक्षा के लिए मुद्रित तैयारी पुस्तक' },
    },
  },
};

export default function BookRequestPage() {
  const { toast } = useToast();
  const [lang, setLang] = useState<Lang>('en');
  const t = COPY[lang];

  const [campaigns, setCampaigns] = useState<Record<BookCode, boolean>>({
    MTS: true,
    POSTMAN: true,
    PA: true,
  });
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [selectedBooks, setSelectedBooks] = useState<BookCode[]>([]);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedBooks, setSubmittedBooks] = useState<BookCode[] | null>(null);

  useEffect(() => {
    fetch('/api/book-request')
      .then((r) => r.json())
      .then((d) => {
        if (d?.campaigns) setCampaigns(d.campaigns);
      })
      .catch(() => {});
  }, []);

  const toggleBook = (code: BookCode) => {
    setSelectedBooks((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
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
    if (selectedBooks.length === 0) {
      toast({ title: 'Select Book(s)', description: 'Choose at least one examination book.', variant: 'destructive' });
      return;
    }
    if (!consent) {
      toast({ title: 'Consent Required', description: 'Please tick the availability update consent box.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/book-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          mobile: cleanMobile,
          selectedBooks,
          consent: true,
          website: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }
      setSubmittedBooks(data.selectedBooks || selectedBooks);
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

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8">
        {submittedBooks ? (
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
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {submittedBooks.map((code) => (
                <span key={code} className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-[#0F172A]">
                  {t.books[code]?.label || code}
                </span>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-4">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setSubmittedBooks(null)}>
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
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Honeypot anti-spam field */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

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

                <div className="space-y-2">
                  <div>
                    <label className="text-sm font-semibold text-[#0F172A]">{t.booksLabel}</label>
                    <p className="text-xs text-slate-500">{t.booksHint}</p>
                  </div>
                  <div className="space-y-2">
                    {(['MTS', 'POSTMAN', 'PA'] as BookCode[]).map((code) => {
                      if (!campaigns[code]) return null;
                      const checked = selectedBooks.includes(code);
                      return (
                        <label
                          key={code}
                          className={cn(
                            'flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors',
                            checked ? 'border-[#D62927] bg-red-50/40' : 'border-slate-200 hover:bg-slate-50'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBook(code)}
                            className="mt-0.5 h-4 w-4 accent-[#D62927]"
                          />
                          <div>
                            <p className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
                              <BookOpen className="h-3.5 w-3.5 text-[#D62927]" /> {t.books[code].label}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">{t.books[code].desc}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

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
