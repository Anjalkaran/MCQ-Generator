import crypto from 'crypto';
import { OFFICIAL_ACADEMIC_SOURCES, type OfficialAcademicSource } from './source-registry';

export type QuestionAuditStatus =
  | 'VERIFIED_CURRENT'
  | 'VERIFIED_HISTORICAL'
  | 'CORRECTION_REQUIRED'
  | 'OUTDATED'
  | 'AMBIGUOUS'
  | 'DUPLICATE_CANDIDATE'
  | 'SOURCE_REQUIRED'
  | 'INCOMPLETE_EXPLANATION'
  | 'TRANSLATION_CORRECTION_REQUIRED'
  | 'OUTSIDE_SYLLABUS'
  | 'HUMAN_REVIEW_REQUIRED';

export interface AmendmentRuleCheck {
  amendmentId: string;
  sourceId: string;
  title: string;
  effectiveDate: string;
  inForce: boolean;
  supersededPattern: RegExp;
  currentPosition: string;
  affectedExams: string[];
  officialReference: string;
}

/**
 * Deterministic verified statutory/order amendment rules checked against every MCQ
 * BEFORE invoking any paid AI model (zero AI cost for known statutory supersessions).
 */
export const VERIFIED_AMENDMENT_RULES: AmendmentRuleCheck[] = [
  {
    amendmentId: 'AMD-POA-2023-REPEAL-1898',
    sourceId: 'SRC-POA-2023',
    title: 'Post Office Act, 2023 repealed Indian Post Office Act, 1898',
    effectiveDate: '2024-06-18',
    inForce: true,
    supersededPattern: /\b(indian\s+post\s+office\s+act[\s,]*1898|ipo\s+act[\s,]*1898|exclusive\s+privilege\s+of\s+conveying\s+letters)\b/i,
    currentPosition: 'The Indian Post Office Act, 1898 was repealed w.e.f. 18 June 2024 by the Post Office Act, 2023 (Act No. 43 of 2023, S.O. 2352(E)). Exclusive privilege of Central Government over letters was abolished.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    officialReference: 'Post Office Act, 2023 (Act 43 of 2023), S.O. 2352(E) w.e.f. 18.06.2024',
  },
  {
    amendmentId: 'AMD-POR-2024-SUPERSEDE-1933',
    sourceId: 'SRC-POR-2024',
    title: 'Post Office Rules, 2024 & Regulations, 2024 superseded IPO Rules, 1933',
    effectiveDate: '2024-12-16',
    inForce: true,
    supersededPattern: /\b(indian\s+post\s+office\s+rules[\s,]*1933|ipo\s+rules[\s,]*1933)\b/i,
    currentPosition: 'The Indian Post Office Rules, 1933 have been superseded by the Post Office Rules, 2024 (G.S.R. 768(E)) and Post Office Regulations, 2024 w.e.f. 16 December 2024.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    officialReference: 'Post Office Rules, 2024 (G.S.R. 768(E)) & Post Office Regulations, 2024 w.e.f. 16.12.2024',
  },
  {
    amendmentId: 'AMD-POSB-MIS-LIMIT-2023',
    sourceId: 'SRC-POSB-GSPR',
    title: 'POMIS Maximum Deposit Limit Increased (₹4.5L/₹9L -> ₹9L/₹15L)',
    effectiveDate: '2023-04-01',
    inForce: true,
    supersededPattern: /\b(mis|monthly\s+income\s+scheme).*(4\.5\s*lakh|4,50,000|450000)/i,
    currentPosition: 'Maximum deposit limit in Post Office Monthly Income Scheme (POMIS) was enhanced to ₹9 lakh (single) and ₹15 lakh (joint) w.e.f. 01 April 2023.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP'],
    officialReference: 'MoF (DEA) Notification & DoP SB Order 2023 (w.e.f. 01.04.2023)',
  },
  {
    amendmentId: 'AMD-POSB-SCSS-LIMIT-2023',
    sourceId: 'SRC-POSB-GSPR',
    title: 'SCSS Maximum Deposit Limit Increased (₹15L -> ₹30L)',
    effectiveDate: '2023-04-01',
    inForce: true,
    supersededPattern: /\b(scss|senior\s+citizen\s+savings\s+scheme).*(15\s*lakh|15,00,000|1500000)/i,
    currentPosition: 'Maximum deposit limit in Senior Citizen Savings Scheme (SCSS) was doubled from ₹15 lakh to ₹30 lakh w.e.f. 01 April 2023.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP'],
    officialReference: 'MoF (DEA) Notification & DoP SB Order 2023 (w.e.f. 01.04.2023)',
  },
];

export function matchOfficialSourcesForQuestion(text: string): OfficialAcademicSource[] {
  const lower = text.toLowerCase();
  return OFFICIAL_ACADEMIC_SOURCES.filter((src) =>
    src.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );
}

export function detectAmendmentImpact(text: string): AmendmentRuleCheck[] {
  return VERIFIED_AMENDMENT_RULES.filter((rule) => rule.supersededPattern.test(text));
}

export function computeContentChecksum(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(' ').filter((w) => w.length > 2));
  const setB = new Set(b.split(' ').filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter++;
  return inter / (setA.size + setB.size - inter);
}
