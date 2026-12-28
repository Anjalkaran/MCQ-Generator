/**
 * SHARED EN–TA–HI DEPARTMENTAL TERMINOLOGY GLOSSARY (§5)
 *
 * Used across MCQs, study materials, explanations, and Academy video content.
 * Preserves familiar departmental abbreviations (GDS, PLI, RPLI, POSB, BPM, DA, DA/DR, TRCA).
 */

export interface GlossaryEntry {
  en: string;
  ta: string;
  hi: string;
  abbreviation?: string;
}

export const DEPARTMENTAL_GLOSSARY: GlossaryEntry[] = [
  { en: 'Suspension', ta: 'தற்காலிகப் பணி இடைநீக்கம்', hi: 'निलंबन' },
  { en: 'Dismissal', ta: 'பணிநீக்கம் (Dismissal)', hi: 'बर्खास्तगी (Dismissal)' },
  { en: 'Removal', ta: 'பணியிலிருந்து நீக்குதல் (Removal)', hi: 'सेवा से हटाना (Removal)' },
  { en: 'Subsistence Allowance', ta: 'பிழைப்பூதியம்', hi: 'निर्वाह भत्ता' },
  { en: 'Disciplinary Authority', ta: 'ஒழுங்கு நடவடிக்கை அதிகாரி', hi: 'अनुशासनिक प्राधिकारी' },
  { en: 'Earned Leave', ta: 'ஈட்டிய விடுப்பு', hi: 'अर्जित अवकाश', abbreviation: 'EL' },
  { en: 'Half Pay Leave', ta: 'அரை ஊதிய விடுப்பு', hi: 'अर्ध-वेतन अवकाश', abbreviation: 'HPL' },
  { en: 'Undelivered Article', ta: 'பட்டுவாடா செய்யப்படாத அஞ்சல் பொருள்', hi: 'अवितरित डाक वस्तु' },
  { en: 'Sorting Hub', ta: 'அஞ்சல் பிரிப்பு மையம்', hi: 'छँटाई केंद्र (Sorting Hub)' },
  { en: 'Branch Postmaster', ta: 'கிளை அஞ்சலக அதிகாரி (BPM)', hi: 'शाखा डाकपाल (BPM)', abbreviation: 'BPM' },
  { en: 'State Election Commission', ta: 'மாநிலத் தேர்தல் ஆணையம்', hi: 'राज्य निर्वाचन आयोग' },
  { en: 'Constitutional Body', ta: 'அரசியலமைப்பு அமைப்பு', hi: 'संवैधानिक निकाय' },
  { en: 'Shortcut', ta: 'குறுக்கு வழி', hi: 'शॉर्टकट (सरल विधि)' },
  { en: 'Dearness Allowance', ta: 'அகவிலைப்படி (DA)', hi: 'महंगाई भत्ता (DA)', abbreviation: 'DA' },
  { en: 'Nepotism', ta: 'உறவினர் சலுகை', hi: 'भाई-भतीजावाद' },
  { en: 'Public Servants', ta: 'அரசு ஊழியர்கள்', hi: 'लोक सेवक' },
];

export function formatGlossaryPromptBlock(): string {
  return DEPARTMENTAL_GLOSSARY.map(
    (g) => `- ${g.en}: TA="${g.ta}" | HI="${g.hi}"`
  ).join('\n');
}
