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
  /** Checks whether the question/answer genuinely teaches the SUPERSEDED rule (avoids false positives on questions that already teach the NEW rule). */
  matchesOutdated: (q: { question: string; correctAnswer: string; explanation?: string }) => boolean;
  currentPosition: string;
  affectedExams: string[];
  officialReference: string;
}

/**
 * Precision-calibrated statutory/order amendment checks.
 * Specifically distinguishes questions that ALREADY teach the amended 2023/2024 law
 * from questions whose correct answer or premise still teaches a superseded rule.
 */
export const VERIFIED_AMENDMENT_RULES: AmendmentRuleCheck[] = [
  {
    amendmentId: 'AMD-POA-2023-REPEAL-1898',
    sourceId: 'SRC-POA-2023',
    title: 'Post Office Act, 2023 repealed Indian Post Office Act, 1898',
    effectiveDate: '2024-06-18',
    inForce: true,
    matchesOutdated: ({ question, correctAnswer, explanation = '' }) => {
      const q = question.toLowerCase();
      const a = correctAnswer.toLowerCase();
      const e = explanation.toLowerCase();
      // False-positive guard: if question/answer explicitly teaches the 2023 Act or repeal transition, it is ALREADY current!
      if (/\b(post office act[\s,]*2023|repeal|replace|replaces|replaced|supersede|superseded)\b/.test(`${q} ${a} ${e}`)) {
        return false;
      }
      return /\b(indian\s+post\s+office\s+act[\s,]*1898|ipo\s+act[\s,]*1898|exclusive\s+privilege\s+of\s+conveying\s+letters)\b/.test(`${q} ${a}`);
    },
    currentPosition: 'The Indian Post Office Act, 1898 was repealed w.e.f. 18 June 2024 by the Post Office Act, 2023 (Act No. 43 of 2023, S.O. 2352(E)). Exclusive privilege over letters was abolished.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    officialReference: 'Post Office Act, 2023 (Act 43 of 2023), S.O. 2352(E) w.e.f. 18.06.2024',
  },
  {
    amendmentId: 'AMD-POR-2024-SUPERSEDE-1933',
    sourceId: 'SRC-POR-2024',
    title: 'Post Office Rules, 2024 & Regulations, 2024 superseded IPO Rules, 1933',
    effectiveDate: '2024-12-16',
    inForce: true,
    matchesOutdated: ({ question, correctAnswer, explanation = '' }) => {
      const all = `${question} ${correctAnswer} ${explanation}`.toLowerCase();
      if (/\b(post office rules[\s,]*2024|post office regulations[\s,]*2024|supersede|suppress|replace)\b/.test(all)) {
        return false;
      }
      return /\b(indian\s+post\s+office\s+rules[\s,]*1933|ipo\s+rules[\s,]*1933)\b/.test(`${question} ${correctAnswer}`.toLowerCase());
    },
    currentPosition: 'The Indian Post Office Rules, 1933 were superseded by the Post Office Rules, 2024 (G.S.R. 768(E)) and Post Office Regulations, 2024 w.e.f. 16 December 2024.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    officialReference: 'Post Office Rules, 2024 (G.S.R. 768(E)) & Post Office Regulations, 2024 w.e.f. 16.12.2024',
  },
  {
    amendmentId: 'AMD-POSB-MIS-LIMIT-2023',
    sourceId: 'SRC-POSB-GSPR',
    title: 'POMIS Maximum Deposit Limit Increased (₹4.5L/₹9L -> ₹9L/₹15L)',
    effectiveDate: '2023-04-01',
    inForce: true,
    matchesOutdated: ({ question, correctAnswer }) => {
      const q = question.toLowerCase();
      const a = correctAnswer.toLowerCase();
      if (!/\b(mis|monthly\s+income)\b/.test(q)) return false;
      return /\b(4\.5\s*lakh|4,50,000|450000)\b/.test(a);
    },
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
    matchesOutdated: ({ question, correctAnswer }) => {
      const q = question.toLowerCase();
      const a = correctAnswer.toLowerCase();
      if (!/\b(scss|senior\s+citizen)\b/.test(q)) return false;
      return /\b(15\s*lakh|15,00,000|1500000)\b/.test(a);
    },
    currentPosition: 'Maximum deposit limit in Senior Citizen Savings Scheme (SCSS) was doubled from ₹15 lakh to ₹30 lakh w.e.f. 01 April 2023.',
    affectedExams: ['MTS', 'POSTMAN', 'PA', 'IP'],
    officialReference: 'MoF (DEA) Notification & DoP SB Order 2023 (w.e.f. 01.04.2023)',
  },
  {
    amendmentId: 'AMD-BNS-2023-REPLACE-IPC',
    sourceId: 'SRC-BNS-2023',
    title: 'Bharatiya Nyaya Sanhita (BNS), 2023 replaced Indian Penal Code, 1860',
    effectiveDate: '2024-07-01',
    inForce: true,
    matchesOutdated: ({ question, correctAnswer, explanation = '' }) => {
      const a = correctAnswer.toLowerCase();
      const e = explanation.toLowerCase();
      if (/\b(bharatiya\s+nyaya\s+sanhita|bns)\b/.test(`${question.toLowerCase()} ${a} ${e}`)) return false;
      return /\b(indian\s+penal\s+code|ipc)\b/.test(a);
    },
    currentPosition: 'The Indian Penal Code, 1860 was replaced by the Bharatiya Nyaya Sanhita (BNS), 2023 w.e.f. 01 July 2024 (e.g., Section 193 IPC corresponds to Section 229 BNS).',
    affectedExams: ['PA', 'IP', 'GROUP B'],
    officialReference: 'Bharatiya Nyaya Sanhita, 2023 (Act 45 of 2023), w.e.f. 01.07.2024',
  },
  {
    amendmentId: 'AMD-PRP-2023-REPLACE-1867',
    sourceId: 'SRC-PRP-2023',
    title: 'Press & Registration of Periodicals Act, 2023 replaced PRB Act, 1867',
    effectiveDate: '2024-03-01',
    inForce: true,
    matchesOutdated: ({ question, correctAnswer, explanation = '' }) => {
      const all = `${question} ${correctAnswer} ${explanation}`.toLowerCase();
      if (/\b(periodicals\s+act[\s,]*2023|repeal|replace)\b/.test(all)) return false;
      return /\b(press\s+and\s+registration\s+of\s+books\s+act[\s,]*1867|prb\s+act[\s,]*1867)\b/.test(`${question} ${correctAnswer}`.toLowerCase());
    },
    currentPosition: 'The Press and Registration of Books Act, 1867 was repealed and replaced by the Press and Registration of Periodicals Act, 2023 w.e.f. 01 March 2024.',
    affectedExams: ['POSTMAN', 'PA', 'IP'],
    officialReference: 'Press and Registration of Periodicals Act, 2023 (Act 51 of 2023), w.e.f. 01.03.2024',
  },
];

export function matchOfficialSourcesForQuestion(text: string): OfficialAcademicSource[] {
  const lower = text.toLowerCase();
  return OFFICIAL_ACADEMIC_SOURCES.filter((src) =>
    src.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );
}

export function detectAmendmentImpact(q: { question: string; correctAnswer: string; explanation?: string }): AmendmentRuleCheck[] {
  return VERIFIED_AMENDMENT_RULES.filter((rule) => rule.matchesOutdated(q));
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
