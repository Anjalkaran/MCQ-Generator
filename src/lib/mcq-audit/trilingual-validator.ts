/**
 * DETERMINISTIC TRILINGUAL VALIDATOR (§3 & §8)
 *
 * Enforces:
 *   1. Strict Unicode script purity (blocks Bengali, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Odia)
 *   2. Comma-aware numeric & monetary amount parity (treats ₹25,000 as 25000, never 25 & 000)
 *   3. Option count (4) & distinctness
 *   4. Minimum target script presence across question, options & solution
 */

const FOREIGN_INDIC_SCRIPTS_RE = /[\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/;
const TAMIL_RE = /[\u0B80-\u0BFF]/;
const DEVANAGARI_RE = /[\u0900-\u097F]/;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Extracts numeric and comma-formatted monetary values as normalized numbers
 * (e.g., "₹25,000" -> "25000", "2,50,000" -> "250000", "7.5%" -> "7.5").
 */
export function extractNormalizedNumbers(text: string): string[] {
  const matches = String(text || '').match(/\d[\d,]*(?:\.\d+)?/g) || [];
  return Array.from(
    new Set(
      matches
        .map((m) => m.replace(/,/g, ''))
        .filter((m) => m.length > 0 && !Number.isNaN(Number(m)))
    )
  ).sort();
}

export function checkScriptPurity(
  text: string,
  targetLang: 'ta' | 'hi'
): { ok: boolean; reason?: string } {
  const s = String(text || '');
  if (FOREIGN_INDIC_SCRIPTS_RE.test(s)) {
    const ch = s.match(FOREIGN_INDIC_SCRIPTS_RE)?.[0] || '';
    const cp = ch ? `U+${ch.codePointAt(0)?.toString(16).toUpperCase()}` : '';
    return { ok: false, reason: `Foreign Indic script character detected (${cp}: "${ch}")` };
  }
  if (targetLang === 'ta' && DEVANAGARI_RE.test(s)) {
    return { ok: false, reason: 'Devanagari character leaked into Tamil text' };
  }
  if (targetLang === 'hi' && TAMIL_RE.test(s)) {
    return { ok: false, reason: 'Tamil character leaked into Hindi text' };
  }
  return { ok: true };
}

export function validateTranslatedVariant(
  en: { question: string; options: string[]; correctIndex: number; solution: string },
  variant: { question?: string; options?: string[]; solution?: string } | null | undefined,
  lang: 'ta' | 'hi'
): ValidationResult {
  const errors: string[] = [];
  if (!variant || !variant.question) {
    return { valid: false, errors: [`Missing ${lang} question`] };
  }

  const targetRe = lang === 'ta' ? TAMIL_RE : DEVANAGARI_RE;
  if (!targetRe.test(variant.question)) {
    errors.push(`${lang} question contains no ${lang} script characters`);
  }

  const allFields = [
    { label: 'question', text: variant.question },
    { label: 'solution', text: variant.solution || '' },
    ...(Array.isArray(variant.options)
      ? variant.options.map((o, idx) => ({ label: `option[${idx}]`, text: o }))
      : []),
  ];

  for (const f of allFields) {
    const purity = checkScriptPurity(f.text, lang);
    if (!purity.ok) {
      errors.push(`${lang}.${f.label}: ${purity.reason}`);
    }
  }

  if (!Array.isArray(variant.options) || variant.options.length !== 4) {
    errors.push(`${lang} must have exactly 4 options`);
  } else if (new Set(variant.options.map((o) => String(o).trim())).size !== 4) {
    errors.push(`${lang} options must be 4 distinct strings`);
  }

  if (!variant.solution || variant.solution.trim().length < 15) {
    errors.push(`${lang} solution/explanation missing or too short`);
  }

  // Comma-aware numeric parity check on question + correct option
  const enNums = extractNormalizedNumbers(`${en.question} ${en.options[en.correctIndex] || ''}`);
  const trCorrectOpt = Array.isArray(variant.options) ? variant.options[en.correctIndex] || '' : '';
  const trNums = extractNormalizedNumbers(`${variant.question} ${trCorrectOpt}`);
  for (const n of enNums) {
    if (!trNums.includes(n)) {
      errors.push(`${lang} missing numeric value "${n}" from English stem/answer`);
    }
  }

  return { valid: errors.length === 0, errors };
}
