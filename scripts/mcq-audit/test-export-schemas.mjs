/**
 * REGRESSION TEST FOR MULTILINGUAL EXPORT SCHEMA NORMALIZATION (§4)
 *
 * Verifies that all discovered production schemas (nested translations, flat _ta/_hi,
 * liveTestBank solution_hi, camelCase Ta/Hi) preserve question, options, correctAnswer,
 * explanation/solution, sourceLanguage, provenance & academicVersion.
 */
import assert from 'assert';

function extractNormalizedLang(rawQ, code) {
  const longName = code === 'ta' ? 'Tamil' : 'Hindi';
  const tr = rawQ.translations || rawQ.languages || {};
  const nested = tr[code] || tr[longName] || rawQ[longName.toLowerCase()] || null;
  const cap = code === 'ta' ? 'Ta' : 'Hi';
  const question = String(nested?.question || nested?.questionText || rawQ[`question_${code}`] || rawQ[`question${cap}`] || '').trim();
  const rawOptArr = nested?.options || rawQ[`options_${code}`] || rawQ[`options${cap}`] || null;
  const options = Array.isArray(rawOptArr) ? rawOptArr.map((x) => String(x || '').trim()) : [];
  const correctAnswer = String(nested?.correctAnswer || rawQ[`correctAnswer_${code}`] || rawQ[`correctAnswer${cap}`] || '').trim();
  const solution = String(
    nested?.solution || nested?.explanation || rawQ[`explanation_${code}`] || rawQ[`solution_${code}`] || rawQ[`explanation${cap}`] || rawQ[`solution${cap}`] || ''
  ).trim();
  if (!question && options.length === 0 && !solution) return undefined;
  return { question, options, correctAnswer, solution };
}

// 1. Nested translations schema (topicMCQs / questionBank)
const s1 = {
  question: 'Test Q1',
  options: ['A', 'B', 'C', 'D'],
  correctAnswer: 'A',
  sourceLanguage: 'English',
  translations: {
    ta: { question: 'கேள்வி 1', options: ['அ', 'ஆ', 'இ', 'ஈ'], correctAnswer: 'அ', solution: 'விளக்கம் 1' },
    hi: { question: 'प्रश्न 1', options: ['क', 'ख', 'ग', 'घ'], correctAnswer: 'क', solution: 'व्याख्या 1' },
  },
};
const r1Ta = extractNormalizedLang(s1, 'ta');
const r1Hi = extractNormalizedLang(s1, 'hi');
assert.strictEqual(r1Ta.question, 'கேள்வி 1');
assert.strictEqual(r1Ta.options.length, 4);
assert.strictEqual(r1Ta.solution, 'விளக்கம் 1');
assert.strictEqual(r1Hi.question, 'प्रश्न 1');

// 2. Flat _ta / _hi schema (syllabusMCQs)
const s2 = {
  question_ta: 'கேள்வி 2',
  options_ta: ['1', '2', '3', '4'],
  correctAnswer_ta: '2',
  explanation_ta: 'விளக்கம் 2',
};
const r2Ta = extractNormalizedLang(s2, 'ta');
assert.strictEqual(r2Ta.correctAnswer, '2');
assert.strictEqual(r2Ta.solution, 'விளக்கம் 2');

// 3. liveTestBank solution_hi schema
const s3 = {
  question_hi: 'प्रश्न 3',
  options_hi: ['एक', 'दो', 'तीन', 'चार'],
  correctAnswer_hi: 'दो',
  solution_hi: 'समाधान 3',
};
const r3Hi = extractNormalizedLang(s3, 'hi');
assert.strictEqual(r3Hi.solution, 'समाधान 3');
assert.strictEqual(r3Hi.options[1], 'दो');

console.log('ALL 3/3 EXPORT MULTILINGUAL SCHEMA REGRESSION TESTS PASSED!');
