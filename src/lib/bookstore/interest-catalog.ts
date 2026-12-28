export type InterestExamCode = 'MTS' | 'POSTMAN' | 'PA';
export type InterestBookType = 'PART_A' | 'PART_B' | 'PYQ';
export type BookInterestChoice = 'English' | 'Tamil' | 'Hindi' | 'NOT_INTERESTED';
export type BookInterestKey = `${InterestExamCode}_${InterestBookType}`;

export const INTEREST_EXAMS: Array<{ code: InterestExamCode; label: string }> = [
  { code: 'MTS', label: 'GDS to MTS' },
  { code: 'POSTMAN', label: 'Postman / Mail Guard' },
  { code: 'PA', label: 'PA / SA' },
];

export const INTEREST_BOOK_TYPES: Array<{ code: InterestBookType; label: string }> = [
  { code: 'PART_A', label: 'Part A – Postal Knowledge' },
  { code: 'PART_B', label: 'Part B – General Subjects' },
  { code: 'PYQ', label: 'Previous Year Question Papers (PYQ)' },
];

export const NINE_PLANNED_BOOKS: Array<{
  key: BookInterestKey;
  exam: InterestExamCode;
  examLabel: string;
  bookType: InterestBookType;
  bookLabel: string;
}> = INTEREST_EXAMS.flatMap((ex) =>
  INTEREST_BOOK_TYPES.map((bt) => ({
    key: `${ex.code}_${bt.code}` as BookInterestKey,
    exam: ex.code,
    examLabel: ex.label,
    bookType: bt.code,
    bookLabel: bt.label,
  }))
);

export const VALID_BOOK_CHOICES = new Set<BookInterestChoice>([
  'English',
  'Tamil',
  'Hindi',
  'NOT_INTERESTED',
]);

export function normalizeIndianMobile(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}
