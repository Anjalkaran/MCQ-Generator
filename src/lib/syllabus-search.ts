/**
 * Syllabus search & alias matching utilities for Anjalkaran Academy 2.0.
 * Supports case-insensitive partial matching, postal abbreviations,
 * and English/Tamil/Hindi educational aliases.
 */

export const POSTAL_TOPIC_ALIASES: Record<string, string[]> = {
  bodmas: ['bodmas', 'simplification', 'brackets', 'arithmetic', 'சுருக்குக', 'सरलीकरण'],
  percentage: ['percentage', 'percent', '%', 'சதவீதம்', 'प्रतिशत'],
  'profit and loss': ['profit', 'loss', 'cost price', 'selling price', 'லாபம்', 'நட்டம்', 'लाभ', 'हानि'],
  'simple interest': ['simple interest', 'si', 'interest', 'தனி வட்டி', 'साधारण ब्याज'],
  average: ['average', 'mean', 'சராசரி', 'औसत'],
  'time and work': ['time and work', 'work', 'wages', 'நேரம் மற்றும் வேலை', 'समय और कार्य'],
  'time and distance': ['time and distance', 'speed', 'train', 'வேகம்', 'दूरी', 'चाल'],
  'unitary method': ['unitary', 'proportion', 'ஓரலகு முறை', 'ऐकिक नियम'],
  postage: ['postage', 'stamps', 'stationery', 'franking', 'payment of postage', 'அஞ்சல் தலை', 'डाक टिकट'],
  'products and services': [
    'posb',
    'sb',
    'rd',
    'td',
    'mis',
    'scss',
    'ssa',
    'ppf',
    'nsc',
    'kvp',
    'mssc',
    'pli',
    'rpli',
    'ippb',
    'apy',
    'saving',
    'savings',
    'banking',
    'insurance',
    'remittance',
    'money order',
    'speed post',
    'registered',
    'parcel',
    'cod',
    'cbs',
    'சேமிப்பு',
    'बचत',
  ],
  organization: ['organization', 'structure', 'dop', 'dg', 'cpmg', 'pmg', 'spos', 'sspos', 'circle', 'division', 'அமைப்பு', 'संगठन'],
  'type of post offices': ['ho', 'so', 'bo', 'gpo', 'head office', 'sub office', 'branch office', 'night post office', 'அஞ்சலக வகைகள்'],
  'business hours': ['business hours', 'working hours', 'night post office', 'late fee', 'வேலை நேரம்'],
  'post boxes': ['post box', 'post bag', 'window delivery', 'அஞ்சல் பெட்டி'],
  'prohibited': ['prohibited', 'explosive', 'dangerous', 'தடை செய்யப்பட்ட'],
  'official postal': ['official', 'service stamps', 'oigs', 'camp bag', 'அரசு அஞ்சல்'],
  definitions: ['manual v', 'volume v', 'vol 5', 'vol v', 'rms', 'hro', 'sro', 'rts', 'mail office', 'transit', 'sorting', 'definitions', 'வரையறைகள்'],
  geography: ['geography', 'rivers', 'mountains', 'states', 'புவியியல்', 'भूगोल'],
  civics: ['civics', 'constitution', 'parliament', 'குடிமையியல்', 'नागरिक शास्त्र'],
  culture: ['culture', 'freedom struggle', 'history', 'இந்திய வரலாறு', 'इतिहास'],
  ethics: ['ethics', 'morale', 'moral', 'அறநெறி', 'नैतिकता'],
};

export interface FlattenedSyllabusTopic {
  id: string;
  name: string;
  questions: number;
  subTopics: string[];
  partName: string;
  sectionName: string;
  partIdx: number;
  sectionIdx: number;
  topicIdx: number;
  searchTokens: string;
}

export function buildSearchTokens(topicName: string, sectionName: string, subTopics: string[] = []): string {
  const lower = `${topicName} ${sectionName} ${subTopics.join(' ')}`.toLowerCase();
  const extraAliases: string[] = [];

  for (const [key, aliases] of Object.entries(POSTAL_TOPIC_ALIASES)) {
    const keyMatched = lower.includes(key);
    const aliasMatched = aliases.some((a) => {
      if (a.length <= 3 && /^[a-z0-9]+$/i.test(a)) {
        return new RegExp(`\\b${a}\\b`, 'i').test(lower);
      }
      return lower.includes(a);
    });
    if (keyMatched || aliasMatched) {
      extraAliases.push(...aliases);
    }
  }

  return `${lower} ${extraAliases.join(' ')}`;
}

export function matchesSyllabusQuery(item: FlattenedSyllabusTopic, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;
  const terms = query.split(/\s+/).filter(Boolean);
  return terms.every((term) => {
    if (term.length <= 3 && /^[a-z0-9]+$/i.test(term)) {
      return new RegExp(`\\b${term}\\b`, 'i').test(item.searchTokens);
    }
    return item.searchTokens.includes(term);
  });
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}

export function matchVideosForTopic(
  videoClasses: any[],
  topicId?: string,
  topicName?: string,
  subTopics: string[] = []
): any[] {
  if (!videoClasses || videoClasses.length === 0) return [];
  const nameLower = (topicName || '').trim().toLowerCase();

  // Extract meaningful keywords (> 2 chars, excluding stop words)
  const stopWords = new Set(['and', 'the', 'for', 'with', 'from', 'into', 'rules', 'general', 'part', 'postal']);
  const keywords = nameLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));

  return videoClasses.filter((v) => {
    // 1. Direct topicId match (Academy 2.0 structured mapping)
    if (topicId && (v.topicId === topicId || (Array.isArray(v.topicIds) && v.topicIds.includes(topicId)))) {
      return true;
    }

    // 2. Smart title/description match for existing YouTube classes
    const hay = `${v.title || ''} ${v.description || ''}`.toLowerCase();
    if (nameLower && hay.includes(nameLower)) return true;

    // Match subtopics (e.g. SB, RD, SSA, PPF, KVP, NSC, PLI)
    if (subTopics.length > 0) {
      for (const sub of subTopics) {
        const subClean = sub.toLowerCase().trim();
        if (subClean.length >= 2 && new RegExp(`\\b${subClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay)) {
          return true;
        }
      }
    }

    // Match if at least 2 significant keywords appear (or 1 distinct keyword like 'postage' or 'bodmas')
    const matched = keywords.filter((kw) => hay.includes(kw));
    if (matched.length >= 2) return true;
    if (matched.length === 1 && ['postage', 'bodmas', 'percentage', 'organization', 'organizational', 'business', 'definitions'].includes(matched[0])) {
      return true;
    }

    return false;
  });
}
