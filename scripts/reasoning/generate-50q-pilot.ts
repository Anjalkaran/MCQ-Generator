/**
 * Generate & Independently Verify the 50-Question Trilingual Reasoning Pilot,
 * export JSON + 3 OOXML .xlsx workbooks, and seed ONLY `anjalkaran-staging` (`reasoningV2`).
 */

import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { execSync } from 'child_process';
import { generate50QuestionPilot } from '../../src/lib/reasoning/generators';
import { verifyReasoningBank } from '../../src/lib/reasoning/independent-verifier';

// ============================================================================
// Minimal Zero-Dependency Valid OOXML (.xlsx) Writer (ZIP Store + XML)
// ============================================================================
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8');
    const comp = zlib.deflateRawSync(e.content);
    const crc = crc32(e.content);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0, 6);
    lh.writeUInt16LE(8, 8); // deflate
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(e.content.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(e.content.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function writeXlsx(filePath: string, sheetName: string, rows: Array<Array<string | number | boolean>>) {
  const safeSheet = sheetName.slice(0, 31).replace(/[\\/*?:[\]]/g, '_');
  const rowXml = rows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          const styleAttr = rIdx === 0 ? ' s="1"' : '';
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"${styleAttr}><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${xmlEscape(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('\n');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
${rowXml}
  </sheetData>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${xmlEscape(safeSheet)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const zipBuf = buildZip([
    { name: '[Content_Types].xml', content: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', content: Buffer.from(rootRels, 'utf8') },
    { name: 'xl/workbook.xml', content: Buffer.from(workbookXml, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', content: Buffer.from(workbookRels, 'utf8') },
    { name: 'xl/styles.xml', content: Buffer.from(stylesXml, 'utf8') },
    { name: 'xl/worksheets/sheet1.xml', content: Buffer.from(sheetXml, 'utf8') },
  ]);

  fs.writeFileSync(filePath, zipBuf);
}

// ============================================================================
// Firestore REST API Seeder for anjalkaran-staging ONLY
// ============================================================================
function toFirestoreValue(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof v === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val !== undefined) fields[k] = toFirestoreValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function seedStagingReasoningV2(questions: ReturnType<typeof generate50QuestionPilot>) {
  const STAGING_PROJECT = 'anjalkaran-staging';
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  if (!token) throw new Error('Could not obtain gcloud access token for staging seed');

  let seeded = 0;
  for (const q of questions) {
    const url = `https://firestore.googleapis.com/v1/projects/${STAGING_PROJECT}/databases/(default)/documents/reasoningV2/${encodeURIComponent(q.id)}`;
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(q)) {
      if (val !== undefined) fields[k] = toFirestoreValue(val);
    }
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Failed seeding ${q.id} to ${STAGING_PROJECT}: ${res.status} ${txt}`);
    }
    seeded++;
  }
  return seeded;
}

async function main() {
  const docsDir = path.resolve(process.cwd(), 'docs', 'academy-v2');
  fs.mkdirSync(docsDir, { recursive: true });

  const questions = generate50QuestionPilot();
  const report = verifyReasoningBank(questions);

  console.log(`Generated: ${questions.length} questions`);
  console.log(`Independent Verification: ${report.passed}/${report.total} PASS (${report.failed} failed)`);
  console.log(`Duplicate IDs: ${report.duplicateIds.length}, Duplicate Fingerprints: ${report.duplicateFingerprints.length}`);

  if (report.failed > 0 || report.duplicateIds.length > 0 || report.duplicateFingerprints.length > 0) {
    for (const r of report.results.filter((x) => !x.passed)) {
      console.error(`FAIL ${r.questionId} (${r.topic}):`, r.errors);
    }
    process.exit(1);
  }

  // 1. Export REASONING_50_QUESTION_PILOT.json
  fs.writeFileSync(
    path.join(docsDir, 'REASONING_50_QUESTION_PILOT.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: questions.length, verification: { passed: report.passed, failed: report.failed }, questions }, null, 2),
    'utf8'
  );

  // 2. Export REASONING_QUESTION_SCHEMA.json (JSON Schema draft-07)
  const schemaJson = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: 'AnjalkaranReasoningQuestionV2',
    description: 'Canonical Trilingual (EN/TA/HI) Reasoning Question Schema with Programmatic SVG Diagrams (RRB99 Standard)',
    type: 'object',
    required: [
      'id', 'examCategories', 'subject', 'topic', 'subtopic', 'difficulty', 'questionType',
      'question', 'options', 'correctOptionId', 'explanation', 'incorrectOptionAnalysis',
      'solutionSteps', 'provenance', 'sourceReference', 'verificationStatus', 'independentProof',
      'status', 'version', 'createdAt',
    ],
    properties: {
      id: { type: 'string', pattern: '^RSN-[A-Z0-9-]+$' },
      examCategories: { type: 'array', items: { enum: ['PA', 'IP', 'GROUP B', 'MTS', 'POSTMAN'] }, minItems: 1 },
      subject: { const: 'Reasoning & Analytical Ability' },
      topic: { type: 'string' },
      subtopic: { type: 'string' },
      difficulty: { enum: ['EASY', 'MEDIUM', 'HARD'] },
      questionType: { enum: ['PICTORIAL_2X2', 'DIAGRAM_TEXT_OPTIONS', 'TEXT_WITH_VISUAL_SOLUTION'] },
      question: { type: 'object', required: ['en', 'ta', 'hi'] },
      options: { type: 'array', minItems: 4, maxItems: 4 },
      correctOptionId: { enum: ['A', 'B', 'C', 'D'] },
      explanation: { type: 'object', required: ['en', 'ta', 'hi'] },
      incorrectOptionAnalysis: { type: 'object', required: ['en', 'ta', 'hi'] },
      solutionSteps: { type: 'array', minItems: 2 },
      shortcut: { type: 'object', required: ['en', 'ta', 'hi'] },
      questionDiagram: { type: 'object' },
      solutionDiagram: { type: 'object' },
      provenance: { enum: ['MODEL_QUESTION', 'VERIFIED_PYQ'] },
      sourceReference: { type: 'string' },
      verificationStatus: { enum: ['VERIFIED_INDEPENDENT', 'PENDING_REVIEW'] },
      independentProof: { type: 'string' },
      status: { enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] },
      version: { type: 'integer', minimum: 1 },
      createdAt: { type: 'string', format: 'date-time' },
    },
  };
  fs.writeFileSync(path.join(docsDir, 'REASONING_QUESTION_SCHEMA.json'), JSON.stringify(schemaJson, null, 2), 'utf8');

  // 3. Export REASONING_OFFICIAL_SYLLABUS_MATRIX.xlsx
  writeXlsx(path.join(docsDir, 'REASONING_OFFICIAL_SYLLABUS_MATRIX.xlsx'), 'Official Syllabus Matrix', [
    ['Exam Cadre', 'Paper & Part', 'Reasoning Questions', 'Marks', 'Official Directorate Order', 'Syllabus Prescription', 'Reasoning Type Focus', 'Included in Pilot'],
    ['GDS to MTS / Departmental MTS', 'Paper I Part B', 0, 0, 'F. No. 17-08/2018-SPB-I (10.05.2019)', 'General Awareness (10 Q) + Basic Arithmetic (10 Q) — No Reasoning section', 'N/A (Not Prescribed)', 'No'],
    ['GDS to Postman / Mail Guard', 'Paper I Part B', 0, 0, 'F. No. 17-08/2018-SPB-I (10.05.2019)', 'General Awareness (10 Q) + Basic Arithmetic (10 Q) — No Reasoning section', 'N/A (Not Prescribed)', 'No'],
    ['LGO / GDS to PA/SA', 'Paper I Part B', 20, 20, 'F. No. 17-08/2018-SPN-I (10.05.2019 & subsequent amendments)', 'Reasoning and Analytical Ability (Non-Verbal / Pictorial)', 'Pictorial Series, Mirror & Water Images, Paper Folding & Cutting, Figure Matrix, Figure Counting, Cubes & Dice, Venn Diagrams, Analytical', 'Yes (50/50)'],
    ['Inspector Posts (IP) LDCE', 'Paper IV / Aptitude', 25, 50, 'Directorate IP LDCE Revised Pattern', 'Logical & Analytical Reasoning', 'Venn Diagrams, Direction & Distance, Number Series, Cubes & Dice, Figure Series, Analytical Deduction', 'Yes (50/50)'],
    ['PS Group B LDCE', 'Paper II Aptitude', 15, 30, 'Directorate Group B LDCE Pattern', 'Analytical & Quantitative Reasoning', 'Direction & Distance, Number Series, Logical Deduction', 'Yes (10/50)'],
  ]);

  // 4. Export REASONING_PYQ_SOURCE_REGISTER.xlsx
  writeXlsx(path.join(docsDir, 'REASONING_PYQ_SOURCE_REGISTER.xlsx'), 'PYQ Source Register', [
    ['Source ID', 'Exam Cadre', 'Circle / Authority', 'Exam Year', 'Document Type', 'Official Source Channel', 'Answer Key Status', 'Usage Policy'],
    ['PYQ-SRC-01', 'PA/SA (LGO & GDS)', 'Department of Posts Directorate', '2019–2024', 'Revised Syllabus Order (F. No. 17-08/2018-SPN-I)', 'indiapost.gov.in / Directorate SPN-I', 'Authoritative Syllabus', 'Primary syllabus authority'],
    ['PYQ-SRC-02', 'PA/SA (LGO)', 'Tamil Nadu Postal Circle', '2023', 'Question Booklet & Provisional/Final Key', 'tamilnadupost.nic.in / cept.gov.in', 'Circle Final Key Reference', 'Pattern analysis only; zero copyrighted image copying'],
    ['PYQ-SRC-03', 'PA/SA (LGO)', 'Tamil Nadu Postal Circle', '2024', 'Question Booklet & Final Answer Key', 'tamilnadupost.nic.in / cept.gov.in', 'Circle Final Key Reference', 'Pattern analysis only; fresh original SVG MODEL_QUESTIONs'],
    ['PYQ-SRC-04', 'PA/SA (LGO)', 'Karnataka & Kerala Circles', '2022–2024', 'Non-Verbal Paper I Part B Booklets', 'Official Circle Notifications / Discovery Archive', 'Cross-checked pattern distribution', 'Topic weightage calibration only'],
    ['PYQ-SRC-05', 'Inspector Posts (IP)', 'Department of Posts (All India)', '2022–2024', 'IP LDCE Paper IV Reasoning Section', 'indiapost.gov.in / cept.gov.in', 'Official Final Key', 'Analytical topic calibration (Direction, Series, Dice)'],
  ]);

  // 5. Export REASONING_PILOT_ANSWER_VERIFICATION.xlsx
  const verRows: Array<Array<string | number | boolean>> = [
    ['Question ID', 'Topic', 'Subtopic', 'Exam Categories', 'Format', 'Difficulty', 'Stored Answer', 'Independent Solver Answer', '4 Distinct Options', 'Trilingual EN/TA/HI', 'Provenance', 'Status', 'Independent Proof'],
  ];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const r = report.results[i];
    verRows.push([
      q.id,
      q.topic,
      q.subtopic,
      q.examCategories.join(', '),
      q.questionType,
      q.difficulty,
      q.correctOptionId,
      r.independentAnswerId || 'FAIL',
      r.distinctOptions ? 'YES' : 'NO',
      r.trilingualComplete ? 'YES' : 'NO',
      q.provenance,
      r.passed ? 'PASS' : 'FAIL',
      q.independentProof,
    ]);
  }
  writeXlsx(path.join(docsDir, 'REASONING_PILOT_ANSWER_VERIFICATION.xlsx'), 'Pilot Verification', verRows);

  console.log('Exported JSON + 3 XLSX files to docs/academy-v2/');

  // 6. Seed anjalkaran-staging Firestore `reasoningV2`
  if (process.argv.includes('--seed-staging')) {
    const count = await seedStagingReasoningV2(questions);
    console.log(`Seeded ${count} verified Reasoning V2 pilot questions to anjalkaran-staging/reasoningV2`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
