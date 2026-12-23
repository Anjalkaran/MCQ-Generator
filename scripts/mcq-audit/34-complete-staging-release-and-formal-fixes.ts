/**
 * STEP 2: COMPLETE STAGING RELEASE, FORMAL EXAM FIXES & ARITHMETIC INTEGRATION
 *
 * Strictly READ-ONLY on `quizwiz-be479`. Writes ONLY to `anjalkaran-staging`. $0.00 AI cost.
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';
import { MTS_BLUEPRINT, POSTMAN_BLUEPRINT, PA_BLUEPRINT } from '../../src/lib/exam-blueprints';
import { IP_BLUEPRINT } from '../../src/lib/exam-blueprints-ip';
import { checkScriptPurity } from '../../src/lib/mcq-audit/trilingual-validator';

const STAGING = 'anjalkaran-staging';
const DOCS_DIR = path.join(process.cwd(), 'docs', 'academy-v2');
const SCRATCH_DIR = path.join(process.cwd(), 'scratch', 'mcq-audit');

function stemNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function topicNorm(s: string): string {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function fetchAllDocs(token: string, col: string) {
  const docs: any[] = [];
  let pageToken = '';
  while (true) {
    const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/${col}?pageSize=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Connection: 'close' }, signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`GET ${col} failed: ${res.status}`);
    const data = (await res.json()) as any;
    if (Array.isArray(data.documents)) docs.push(...data.documents);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return docs;
}

async function patchRawStagingDoc(token: string, col: string, docId: string, fields: Record<string, any>) {
  const url = `https://firestore.googleapis.com/v1/projects/${STAGING}/databases/(default)/documents/${col}/${encodeURIComponent(docId)}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Connection: 'close' },
        body: JSON.stringify({ fields }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) throw new Error(`PATCH ${col}/${docId} failed: ${res.status} ${(await res.text()).slice(0, 150)}`);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }
}

function toFsVal(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsVal) } };
  if (typeof v === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) if (val !== undefined) fields[k] = toFsVal(val);
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function matchTopicKeywords(topicName: string, text: string): boolean {
  const tn = topicNorm(topicName);
  const hay = topicNorm(text);

  if (tn.includes('organization of the department')) return /postal services board|psb|dak bhawan|postal circle|secretary posts|dg posts|base circle|head office|sub office|branch office/.test(hay);
  if (tn.includes('type of post offices')) return /head post office|sub post office|branch post office|night post office|mobile post office|edbo/.test(hay);
  if (tn.includes('business hours')) return /business hours|sunday|post office holiday|late fee|registered.*hours/.test(hay);
  if (tn.includes('payment of postage')) return /franking|postage stamp|prepayment|revenue stamp|defaced stamp|impressed stamp/.test(hay);
  if (tn.includes('packing sealing and posting')) return /packing|sealing|affixing|postage stamp.*top right|wax seal/.test(hay);
  if (tn.includes('methods of address')) return /pin code|address|addressee|care of|poste restante/.test(hay);
  if (tn.includes('post boxes and post bags')) return /post box|post bag|renter|security deposit/.test(hay);
  if (tn.includes('duties of letter box peon')) return /letter box|clearance|peon|hour plate/.test(hay);
  if (tn.includes('official postal articles')) return /official postal|on india government service|service stamp|oigs/.test(hay);
  if (tn.includes('prohibited postal articles')) return /prohibited|explosive|narcotic|indecent|obscene|live animal/.test(hay);
  if (tn.includes('products and services') || tn.includes('product consolidation')) return /posb|mis|scss|ppf|ssa|kvp|nsc|pli|rpli|speed post|parcel|ippb/.test(hay);
  if (tn.includes('definitions')) return /mail bag|due mail|station bundle|sorting|transit bag|mail office|rms/.test(hay);

  if (/knowledge of postal business|supply of forms|sale of stamps|postman s book|address to be noted|damaged articles|receipts for articles|high value delivery|instruction for delivery|realization of postage|receipts of addresses|illiterate|pardanashin|insured articles addressed to minors|village postman/.test(tn)) {
    return /postman|village postman|window delivery|illiterate|thumb impression|pardanashin|refused|redirection|insured article|postal manual volume vi|vol vi/.test(hay);
  }
  if (/e money orders|e mo|lunatics/.test(tn)) return /emo|money order|payee|remitter|minor|lunatic/.test(hay);
  if (/portfolio and its contents|stationery|preparation of daily report|mail abstract|exchange of mails|cage tb|disposal of mails|closing of transit bags|mail guard|quitting van|a order and b order/.test(tn)) {
    return /rms|mail guard|mail agent|transit bag|mail abstract|daily report|cage tb|a order|b order|sorting office|tmo|postal manual vol vii|vol vii/.test(hay);
  }

  if (tn.includes('post office act 2023')) return /post office act 2023|act 43 of 2023|section 16|section 3 2|section 5/.test(hay);
  if (tn.includes('post office rules 2024') || tn.includes('regulations 2024') || tn.includes('post office guide part i')) return /post office rules 2024|post office regulations 2024|gsr 767|gsr 768|gsr 769|post office act 2023/.test(hay);
  if (tn.includes('post office guide part ii') || tn.includes('inland foreign post') || tn.includes('foreign post')) return /foreign post|customs|cn 22|cn 23|ems|international|air mail|universal postal/.test(hay);
  if (tn.includes('government savings promotion act') || tn.includes('government savings promotion rules') || tn.includes('savings bank') || tn.includes('posb')) return /gspr 2018|government savings|posb|sb order|cbs|finacle/.test(hay);
  if (tn.includes('savings account scheme 2019')) return /savings account|posa|minimum balance|joint a|joint b/.test(hay);
  if (tn.includes('recurring deposit')) return /recurring deposit|rd account/.test(hay);
  if (tn.includes('time deposit')) return /time deposit|td account/.test(hay);
  if (tn.includes('monthly income')) return /monthly income|mis|pomis/.test(hay);
  if (tn.includes('senior citizens')) return /senior citizen|scss/.test(hay);
  if (tn.includes('national savings certificate')) return /national savings certificate|nsc/.test(hay);
  if (tn.includes('kisan vikas patra')) return /kisan vikas patra|kvp/.test(hay);
  if (tn.includes('public provident fund')) return /public provident fund|ppf/.test(hay);
  if (tn.includes('sukanya samriddhi')) return /sukanya samriddhi|ssa|ssy/.test(hay);
  if (tn.includes('money laundering')) return /pmla|money laundering|kyc|str|ctr/.test(hay);
  if (tn.includes('consumer protection')) return /consumer protection|2019|district commission|pecuniary/.test(hay);
  if (tn.includes('information technology act')) return /information technology act|it act 2000|digital signature|cyber/.test(hay);
  if (tn.includes('it modernisation') || tn.includes('darpan') || tn.includes('apt')) return /darpan|apt 2|finacle|csi|ippb|aeps|emo|imo/.test(hay);
  if (tn.includes('india post payments bank')) return /ippb|india post payments bank|aeps|qr card/.test(hay);
  if (tn.includes('digipin')) return /digipin|digital address identifier|address identifier/.test(hay);
  if (tn.includes('network optimization') || tn.includes('dnk')) return /mnop|nsh|ich|parcel hub|niryat kendra|dnk/.test(hay);
  if (tn.includes('jansuraksha')) return /pmsby|pmjjby|apy|atal pension|jansuraksha/.test(hay);
  if (tn.includes('book of bo rules') || tn.includes('postal manual volume')) return /branch office|bo slip|bo journal|postal manual|volume ii|volume iii|volume iv|volume viii/.test(hay);
  if (tn.includes('cca rules')) return /ccs cca|rule 10|rule 14|rule 15|suspension|disciplinary authority|major penalty|minor penalty/.test(hay);
  if (tn.includes('conduct rules')) return /ccs conduct|rule 13|gift|movable|immovable/.test(hay);
  if (tn.includes('leave rules')) return /earned leave|half pay leave|child care leave|casual leave|ccs leave/.test(hay);
  if (tn.includes('gds')) return /gds|gramin dak sevak|trca|compassionate engagement|bpm|abpm/.test(hay);
  if (tn.includes('constitution of india')) return /constitution|article 311|fundamental right|directive principle|preamble|supreme court|high court|article 338/.test(hay);
  if (tn.includes('administrative tribunal')) return /administrative tribunal|cat|act 1985/.test(hay);
  if (tn.includes('rti act')) return /rti act|2005|cpio|first appellate|30 days|48 hours/.test(hay);
  if (tn.includes('fr and sr')) return /fr 53|fr sr|subsistence allowance|pay fixation|travelling allowance/.test(hay);
  if (tn.includes('pension') || tn.includes('nps') || tn.includes('gpf') || tn.includes('gratuity')) return /pension|nps|gpf|gratuity|commutation/.test(hay);
  if (tn.includes('sexual harassment')) return /posh|sexual harassment|2013|internal committee/.test(hay);
  if (tn.includes('prevention of corruption') || tn.includes('gfr') || tn.includes('procurement') || tn.includes('apar')) return /corruption|gfr|procurement|apar|vigilance/.test(hay);
  if (tn.includes('pli') || tn.includes('rpli')) return /pli|rpli|santosh|suraksha|suvidha|sumangal|poli rules/.test(hay);

  if (tn.includes('indian geography')) return /river|mountain|state|capital|monsoon|soil|geography|himalaya|ganga/.test(hay);
  if (tn.includes('civics')) return /constitution|article|parliament|fundamental right|president|election|panchayat|supreme court/.test(hay);
  if (tn.includes('indian culture') || tn.includes('freedom struggle')) return /gandhi|freedom|1857|congress|culture|dance|festival|heritage|ashoka/.test(hay);
  if (tn.includes('ethics')) return /ethics|integrity|moral|honesty|duty|transparency/.test(hay);
  if (tn.includes('general knowledge')) return /economy|rbi|science|physics|biology|vitamin|planet|budget|sport/.test(hay);
  if (tn.includes('bodmas')) return /bodmas|simplify/.test(hay);
  if (tn.includes('percentage')) return /%|percent/.test(hay);
  if (tn.includes('profit and loss')) return /profit|loss|selling price|cost price/.test(hay);
  if (tn.includes('simple interest')) return /simple interest|compound interest|per annum/.test(hay);
  if (tn.includes('average')) return /average/.test(hay);
  if (tn.includes('time and work')) return /days.*together|working together|clerk a|work/.test(hay);
  if (tn.includes('time and distance')) return /km\/h|speed|distance|train/.test(hay);
  if (tn.includes('unitary method')) return /ratio|packets|beat|unitary|cost of/.test(hay);
  return false;
}

function matchArithmeticBlueprint(topicName: string, qTopic: string, qText: string): boolean {
  const tn = topicNorm(topicName);
  const qt = topicNorm(qTopic);
  if (tn.includes('bodmas') && qt.includes('bodmas')) return true;
  if (tn.includes('percentage') && qt.includes('percentage')) return true;
  if (tn.includes('profit and loss') && qt.includes('profit')) return true;
  if (tn.includes('simple interest') && qt.includes('interest')) return true;
  if (tn.includes('average') && qt.includes('average')) return true;
  if (tn.includes('time and work') && qt.includes('time and work')) return true;
  if (tn.includes('time and distance') && qt.includes('time and distance')) return true;
  if (tn.includes('unitary method') && qt.includes('unitary')) return true;
  return matchTopicKeywords(topicName, `${qTopic} ${qText}`);
}

async function main() {
  const token = execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
  const corrReg = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'FINAL_MCQ_CORRECTION_REGISTER.json'), 'utf8'));
  const comp = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'PHASE6_COMPLETE_MODEL_QUESTIONS.json'), 'utf8'));
  const arith = JSON.parse(fs.readFileSync(path.join(DOCS_DIR, 'PHASE6_DETERMINISTIC_ARITHMETIC.json'), 'utf8'));
  const master = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'canonical-trilingual-master.json'), 'utf8'));

  const [stgLive, stgSyl, stgTopic, stgQb] = await Promise.all([
    fetchAllDocs(token, 'liveTestBank'),
    fetchAllDocs(token, 'syllabusMCQs'),
    fetchAllDocs(token, 'topicMCQs'),
    fetchAllDocs(token, 'questionBank'),
  ]);
  console.log(`Fetched live=${stgLive.length}, syl=${stgSyl.length}, topic=${stgTopic.length}, qb=${stgQb.length}`);

  // -------------------------------------------------------------------------
  // 1. RESOLVE & PATCH ALL 22 FORMAL_EXAM_RESERVED ITEMS IN liveTestBank
  // -------------------------------------------------------------------------
  const liveFixesApplied: any[] = [];
  const liveDocUpdates = new Map<string, any>();

  const parseDocArr = (d: any) => {
    const raw = d.fields?.content?.stringValue;
    if (!raw) return { parsed: null, arr: [] as any[], isArray: false };
    const parsed = JSON.parse(raw);
    const isArray = Array.isArray(parsed);
    const arr = isArray ? parsed : parsed.mcqs || parsed.questions || [];
    return { parsed, arr, isArray };
  };

  for (const d of stgLive) {
    const docId = d.name.split('/').pop();
    const { parsed, arr, isArray } = parseDocArr(d);
    if (!parsed) continue;
    let modified = false;
    const newArr: any[] = [];

    for (let idx = 0; idx < arr.length; idx++) {
      const q = { ...arr[idx] };
      const qText = typeof q.question === 'string' ? q.question : '';
      const uid = `liveTestBank::${docId}::${idx}`;
      let keep = true;

      if (docId === '0v0ilA8BL8ZrYmn7lHcy' && idx === 40) {
        q.options = ['₹20,000', '₹50,000', '₹1,00,000', '₹2,00,000'];
        q.correctAnswer = '₹1,00,000';
        q.explanation = 'Under Post Office Regulations, 2024 (Reg. 28), domestic accountable items can be insured up to ₹1,00,000.';
        q.officialCitation = 'Post Office Regulations, 2024, Reg. 28';
        q.effectiveDate = '2024-12-16';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations; // Avoid stale pre-correction translation
        modified = true;
        liveFixesApplied.push({ r: 4, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === '9Q8TfNqgbsNejaAdHZPa' && idx === 131) {
        q.explanation = 'Historical position: PO Guide Clause 83 / Section 4 of the repealed Indian Post Office Act, 1898 defined exclusive privilege. Current law: Under The Post Office Act, 2023 (w.e.f. 18.06.2024, Section 16), the exclusive privilege over conveying letters has been abolished.';
        q.officialCitation = 'The Post Office Act, 2023, Section 16 (Historical 1898 Act Sec. 4)';
        q.effectiveDate = '2024-06-18';
        q.academicStatus = 'VERIFIED_HISTORICAL';
        modified = true;
        liveFixesApplied.push({ r: 5, uid, status: 'VERIFIED_HISTORICAL', newAns: q.correctAnswer });
      } else if (docId === 'CW49ug5G1JElsPfIJBYr' && idx === 13) {
        q.options = ['The Indian Penal Code', 'The Post Office Act, 2023', 'The Information Technology Act, 2000', 'The Consumer Protection Act'];
        q.correctAnswer = 'The Post Office Act, 2023';
        q.explanation = 'Section 9 of The Post Office Act, 2023 (w.e.f. 18.06.2024) empowers interception/detention of postal articles in public emergency or public safety (replacing Section 26 of the repealed Indian Post Office Act, 1898).';
        q.officialCitation = 'The Post Office Act, 2023, Section 9';
        q.effectiveDate = '2024-06-18';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 6, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'HirsGq4S1ohyWxDUr1H9' && idx === 11) {
        q.correctAnswer = 'Rs.9 lakh';
        q.explanation = 'W.e.f. 01.04.2023 (MoF Notification / GSPR 2018), the maximum deposit limit in a single MIS account is Rs. 9 lakh (and Rs. 15 lakh in a joint MIS account).';
        q.officialCitation = 'DoP SB Order / MoF Notification w.e.f. 01.04.2023';
        q.effectiveDate = '2023-04-01';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        modified = true;
        liveFixesApplied.push({ r: 7, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'HirsGq4S1ohyWxDUr1H9' && idx === 17) {
        q.options = ['Rs.10 lakh', 'Rs.30 lakh', 'Rs.15 lakh', 'Rs.20 lakh'];
        q.correctAnswer = 'Rs.30 lakh';
        q.explanation = 'W.e.f. 01.04.2023 (MoF Notification / GSPR 2018), the maximum deposit limit under Senior Citizens Savings Scheme (SCSS) is Rs. 30 lakh.';
        q.officialCitation = 'DoP SB Order / MoF Notification w.e.f. 01.04.2023';
        q.effectiveDate = '2023-04-01';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        modified = true;
        liveFixesApplied.push({ r: 8, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 26) {
        q.options = ['Loss of ₹40', 'Loss of ₹80', 'Profit of ₹40', 'No Profit No Loss'];
        q.correctAnswer = 'Loss of ₹80';
        q.explanation = 'CP1 = 960 × 100/120 = ₹800; CP2 = 960 × 100/80 = ₹1,200. Total CP = ₹2,000; Total SP = ₹1,920. Overall Loss = ₹2,000 − ₹1,920 = ₹80.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 9, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 27) {
        q.options = ['₹66', '₹65.63', '₹69', '₹72'];
        q.correctAnswer = '₹65.63';
        q.explanation = 'Average CP = (48×5 + 60×3)/8 = 420/8 = ₹52.50/kg. Required SP for 25% gain = 52.50 × 1.25 = ₹65.625 ≈ ₹65.63.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 10, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 29) {
        q.options = ['₹1,000', '₹800', '₹1,500', '₹1,800'];
        q.correctAnswer = '₹800';
        q.explanation = 'Let CP = x. Original SP = 1.2x. New CP = 0.9x; New SP = 1.2x − 60. Gain 25% ⇒ 1.2x − 60 = 1.25(0.9x) = 1.125x ⇒ 0.075x = 60 ⇒ x = ₹800.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 11, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 34) {
        // Mathematically impossible: adding +100 to both CP and SP reduces profit% from 20% to <20%, never 25%.
        keep = false;
        modified = true;
        liveFixesApplied.push({ r: 12, uid, status: 'EXCLUDED', reason: 'Mathematically impossible stem (+100 to both CP & SP cannot raise profit from 20% to 25%)' });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 39) {
        q.options = ['8%', '5.13%', '12%', '15%'];
        q.correctAnswer = '5.13%';
        q.explanation = '5-year SI = 16,500 − 13,500 = ₹3,000 ⇒ 1-year SI = ₹600. Principal = 13,500 − 1,800 = ₹11,700. Rate = (600 × 100)/11,700 ≈ 5.13% p.a.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 13, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 47) {
        q.options = ['43', '45', '56', '49'];
        q.correctAnswer = '56';
        q.explanation = 'Sum of 15 numbers = 15 × 48 = 720. First 8 sum = 360; last 8 sum = 416. Middle number = 360 + 416 − 720 = 56.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 14, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'NE02TI4CVBFOFCUPoRlv' && idx === 53) {
        q.options = ['8', '6', '12', '15'];
        q.correctAnswer = '6';
        q.explanation = 'By alligation: Passed : Failed = (56 − 40) : (60 − 56) = 16 : 4 = 4 : 1. Failed students = (1/5) × 30 = 6.';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 15, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'U0AjE7eoBeRiMpcvafVl' && idx === 22) {
        q.correctAnswer = 'Introduction of a Common Application Form (CAF) to replace multiple scheme-opening forms.';
        q.officialCitation = 'DoP SB Order / Green Initiative Guidelines 2024';
        q.effectiveDate = '2024-04-01';
        q.corrected = true;
        q.academicStatus = 'CORRECTED';
        if (q.translations) delete q.translations;
        modified = true;
        liveFixesApplied.push({ r: 16, uid, status: 'CORRECTED', newAns: q.correctAnswer });
      } else if (docId === 'XTXLHBc2hfarN2o5nmNJ' && idx === 0) {
        // Placeholder example.com URLs
        keep = false;
        modified = true;
        liveFixesApplied.push({ r: 17, uid, status: 'EXCLUDED', reason: 'Placeholder example.com image URLs and unparsed object question' });
      } else if (
        (docId === '2BTOkkM3lnR7qGIl85FG' && idx === 53) ||
        (docId === '4VvteSKL6XRFBAoLuiWh' && [5, 7, 13, 15, 44, 94].includes(idx)) ||
        (docId === '4LJKpWUerDevrNijIeEe' && idx === 149)
      ) {
        const reg = corrReg.entries.find((e: any) => e.uid === uid);
        q.officialCitation = reg?.officialCitation || q.officialCitation || 'Verified Official Source';
        q.academicStatus = 'ALREADY_CORRECT';
        modified = true;
        liveFixesApplied.push({ r: reg?.registerIndex, uid, status: 'ALREADY_CORRECT', newAns: q.correctAnswer });
      }

      if (keep) newArr.push(q);
    }

    if (modified) {
      const updatedContent = isArray ? JSON.stringify(newArr) : JSON.stringify({ ...parsed, mcqs: parsed.mcqs ? newArr : undefined, questions: parsed.questions ? newArr : undefined });
      const fields = { ...(d.fields || {}), content: { stringValue: updatedContent }, updatedAt: { stringValue: new Date().toISOString() } };
      await patchRawStagingDoc(token, 'liveTestBank', docId, fields);
      liveDocUpdates.set(docId, newArr);
    }
  }
  console.log(`Patched ${liveDocUpdates.size} liveTestBank docs (${liveFixesApplied.length} register entries resolved).`);

  // -------------------------------------------------------------------------
  // 2. ENRICH registerIndex: 26 (DIGIPIN) IN topicMCQs & syllabusMCQs
  // -------------------------------------------------------------------------
  const r26Text = 'If a location falls exactly on an intersection of a horizontal and vertical grid line, to which grid is it assigned?';
  const r26Cit = 'DIGIPIN Technical Document, Department of Posts, March 2025 (Grid-Line Coincidence Rules)';
  for (const col of ['topicMCQs', 'syllabusMCQs'] as const) {
    const docs = col === 'topicMCQs' ? stgTopic : stgSyl;
    for (const d of docs) {
      const docId = d.name.split('/').pop();
      const { parsed, arr, isArray } = parseDocArr(d);
      if (!parsed) continue;
      let hit = false;
      const newArr = arr.map((q: any) => {
        if (stemNorm(q.question) === stemNorm(r26Text)) {
          hit = true;
          return {
            ...q,
            officialCitation: r26Cit,
            academicStatus: 'ALREADY_CORRECT',
            solution: 'Per the DIGIPIN Technical Document (Department of Posts, March 2025 — Grid-Line Coincidence Rules), a coordinate falling directly on the intersection of a horizontal and vertical grid line is assigned to the adjoining top-right (north-east) grid.',
          };
        }
        return q;
      });
      if (hit) {
        const updatedContent = isArray ? JSON.stringify(newArr) : JSON.stringify({ ...parsed, mcqs: parsed.mcqs ? newArr : undefined, questions: parsed.questions ? newArr : undefined });
        await patchRawStagingDoc(token, col, docId, { ...(d.fields || {}), content: { stringValue: updatedContent } });
        console.log(`Enriched registerIndex 26 (DIGIPIN) in ${col}/${docId}`);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. RELEASE ALL ELIGIBLE 1,448 MODEL_QUESTIONs + ALL 250 ARITHMETIC TO syllabusMCQs
  // -------------------------------------------------------------------------
  const masterByNorm = new Map<string, any>();
  for (const r of master.records || []) {
    if (r.taStatus === 'QUARANTINED' || r.hiStatus === 'QUARANTINED') continue;
    if (r.question) masterByNorm.set(stemNorm(r.question), r);
  }

  const statIds = new Set([
    'MDL-P6-001', 'MDL-P6-003', 'MDL-P6-004', 'MDL-P6-013', 'MDL-P6-016',
    'MDL-P6-018', 'MDL-P6-020', 'MDL-P6-040', 'MDL-P6-052', 'MDL-P6-053',
    'MDL-P6-056', 'MDL-P6-059', 'MDL-P6W-0001', 'MDL-P6W-0002', 'MDL-P6W-0004',
  ]);

  const acceptedModels: any[] = (comp.questions || []).filter((q: any) => q.status !== 'QUARANTINED');
  const arithByNorm = new Map<string, any>();
  for (const aq of arith.questions || []) {
    arithByNorm.set(stemNorm(aq.question), aq);
  }

  const formatModelQuestion = (q: any) => {
    const norm = stemNorm(q.question);
    const m = masterByNorm.get(norm);
    const isStatutoryCorrected = statIds.has(q.id);
    const item: any = {
      id: q.id,
      question: q.question,
      options: q.options || [],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || q.solution || '',
      solution: q.explanation || q.solution || '',
      officialSourceId: q.officialSourceId || null,
      officialCitation: q.officialCitation || null,
      topic: q.topic || '',
      subject: q.subject || '',
      sourceType: 'MODEL_QUESTION',
      academicStatus: 'RELEASED',
    };
    // Only attach TA/HI translations if verified and NOT stale pre-correction statutory
    if (!isStatutoryCorrected && m) {
      const tr: Record<string, any> = {};
      const taObj = m.translations?.ta || (m.question_ta ? { question: m.question_ta, options: m.options_ta, correctAnswer: m.correctAnswer_ta, solution: m.explanation_ta || '' } : null);
      const hiObj = m.translations?.hi || (m.question_hi ? { question: m.question_hi, options: m.options_hi, correctAnswer: m.correctAnswer_hi, solution: m.explanation_hi || '' } : null);
      if (taObj?.question && Array.isArray(taObj.options) && taObj.options.length >= 2 && checkScriptPurity(taObj.question, 'ta').valid) {
        tr.ta = taObj;
      }
      if (hiObj?.question && Array.isArray(hiObj.options) && hiObj.options.length >= 2 && checkScriptPurity(hiObj.question, 'hi').valid) {
        tr.hi = hiObj;
      }
      if (Object.keys(tr).length > 0) item.translations = tr;
    }
    return item;
  };

  // Index existing staging syllabusMCQs docs
  const sylDocById = new Map<string, any>();
  const sylDocByTopicId = new Map<string, any>();
  const sylDocByTopicNorm = new Map<string, any>();
  for (const d of stgSyl) {
    const docId = d.name.split('/').pop();
    sylDocById.set(docId, d);
    const tid = d.fields?.topicId?.stringValue || '';
    const tname = d.fields?.topicName?.stringValue || d.fields?.topic?.stringValue || '';
    if (tid) sylDocByTopicId.set(tid, d);
    if (tname) sylDocByTopicNorm.set(topicNorm(tname), d);
  }

  const allBps = [
    { exam: 'MTS', bp: MTS_BLUEPRINT },
    { exam: 'POSTMAN', bp: POSTMAN_BLUEPRINT },
    { exam: 'PA', bp: PA_BLUEPRINT },
    { exam: 'IP', bp: IP_BLUEPRINT },
  ];

  // Track which docId owns each blueprint topic
  const docTopics = new Map<string, { docId: string; exam: string; part: string; subject: string; topicId: string; topicName: string; baseFields: any; mcqs: any[]; norms: Set<string>; dirty: boolean }>();
  for (const { exam, bp } of allBps) {
    ((bp as any).parts || []).forEach((part: any, partIdx: number) => {
      (part.sections || []).forEach((sec: any, secIdx: number) => {
        const rawTopics = sec.topics || sec.randomFrom?.topics || [];
        rawTopics.forEach((t: any, tIdx: number) => {
          const tObj = typeof t === 'string' ? { id: `${exam}-${partIdx}-${secIdx}-${tIdx}`, name: t } : { ...t, id: t.id || `${exam}-${partIdx}-${secIdx}-${tIdx}` };
          const tn = topicNorm(tObj.name);
          if (tn.includes('reasoning and analytical ability')) return;
          if (/noting in approx|drafting in approx|draft major penalty charge sheet/.test(tn)) return;

          const existing = sylDocByTopicId.get(tObj.id) || sylDocByTopicNorm.get(tn);
          const docId = existing ? existing.name.split('/').pop() : `mapped-${tObj.id}`;
          if (!docTopics.has(docId)) {
            let arr: any[] = [];
            if (existing?.fields?.content?.stringValue) {
              try {
                const p = JSON.parse(existing.fields.content.stringValue);
                arr = Array.isArray(p) ? p : p.mcqs || p.questions || [];
              } catch {}
            }
            const norms = new Set<string>(arr.map((x: any) => stemNorm(x.question || x.question_en || '')).filter(Boolean));
            docTopics.set(docId, {
              docId,
              exam,
              part: part.partName || '',
              subject: sec.sectionName || sec.title || '',
              topicId: tObj.id,
              topicName: tObj.name,
              baseFields: existing?.fields || {},
              mcqs: arr,
              norms,
              dirty: !existing,
            });
          }
        });
      });
    });
  }

  const releasedModelIds = new Set<string>();
  const releasedArithIds = new Set<string>();
  const unmatchedModels: any[] = [];

  // Map every accepted MODEL_QUESTION into matching blueprint docTopics
  for (const q of acceptedModels) {
    const formatted = formatModelQuestion(q);
    const norm = stemNorm(q.question);
    const isArith = arithByNorm.has(norm) || String(q.id || '').startsWith('MDL-P6A-');
    let matchedCount = 0;

    for (const entry of docTopics.values()) {
      const hit = isArith
        ? matchArithmeticBlueprint(entry.topicName, q.topic || '', q.question || '')
        : matchTopicKeywords(entry.topicName, `${q.topic || ''} ${q.subject || ''} ${q.question || ''}`) ||
          topicNorm(entry.topicName) === topicNorm(q.topic || '');
      if (hit) {
        if (!entry.norms.has(norm)) {
          entry.mcqs.push(formatted);
          entry.norms.add(norm);
          entry.dirty = true;
        }
        matchedCount++;
      }
    }

    // Fallback: if a non-arith model question didn't match specific keywords, map by subject/broad topic
    if (matchedCount === 0) {
      const qt = topicNorm(`${q.topic || ''} ${q.subject || ''}`);
      for (const entry of docTopics.values()) {
        const sn = topicNorm(entry.subject);
        const tn = topicNorm(entry.topicName);
        if ((qt.includes('postal') || qt.includes('po guide')) && tn.includes('products and services')) {
          if (!entry.norms.has(norm)) { entry.mcqs.push(formatted); entry.norms.add(norm); entry.dirty = true; }
          matchedCount++;
        } else if (qt.includes('general awareness') && tn.includes('general knowledge')) {
          if (!entry.norms.has(norm)) { entry.mcqs.push(formatted); entry.norms.add(norm); entry.dirty = true; }
          matchedCount++;
        } else if (sn && qt.includes(sn)) {
          if (!entry.norms.has(norm)) { entry.mcqs.push(formatted); entry.norms.add(norm); entry.dirty = true; }
          matchedCount++;
        }
      }
    }

    if (matchedCount > 0) {
      releasedModelIds.add(q.id);
      if (isArith) releasedArithIds.add(q.id);
    } else {
      unmatchedModels.push({ id: q.id, topic: q.topic, subject: q.subject, question: String(q.question || '').slice(0, 80) });
    }
  }

  // Patch ONLY dirty syllabusMCQs docs to staging in batches of 3
  const allEntries = [...docTopics.values()];
  const dirtyEntries = allEntries.filter((e) => e.dirty);
  console.log(`Patching ${dirtyEntries.length}/${allEntries.length} modified syllabusMCQs docs...`);
  for (let i = 0; i < dirtyEntries.length; i += 3) {
    await Promise.all(
      dirtyEntries.slice(i, i + 3).map((e) => {
        const fields: Record<string, any> = {
          ...(e.baseFields || {}),
          exam: toFsVal(e.exam),
          part: toFsVal(e.part),
          subject: toFsVal(e.subject),
          topicId: toFsVal(e.topicId),
          topicName: toFsVal(e.topicName),
          topic: toFsVal(e.topicName),
          content: toFsVal(JSON.stringify(e.mcqs)),
          updatedAt: toFsVal(new Date().toISOString()),
        };
        return patchRawStagingDoc(token, 'syllabusMCQs', e.docId, fields);
      })
    );
    if ((i + 3) % 15 === 0 || i + 3 >= dirtyEntries.length) {
      console.log(`  Patched ${Math.min(i + 3, dirtyEntries.length)}/${dirtyEntries.length} docs`);
    }
  }

  // Count unique student-accessible questions after release
  const uniqueSyl = new Set<string>();
  const uniqueTopic = new Set<string>();
  const uniqueQb = new Set<string>();
  const uniqueLive = new Set<string>();
  const sylModelIds = new Set<string>();
  const sylArithIds = new Set<string>();

  for (const e of allEntries) {
    for (const q of e.mcqs) {
      const n = stemNorm(q.question || q.question_en || '');
      if (n) uniqueSyl.add(n);
      if (q.id && String(q.id).startsWith('MDL-')) sylModelIds.add(q.id);
      if (q.id && String(q.id).startsWith('MDL-P6A-')) sylArithIds.add(q.id);
    }
  }
  for (const d of stgTopic) {
    for (const q of parseDocArr(d).arr) {
      const n = stemNorm(q.question || q.question_en || '');
      if (n) uniqueTopic.add(n);
    }
  }
  for (const d of stgQb) {
    for (const q of parseDocArr(d).arr) {
      const n = stemNorm(q.question || q.question_en || '');
      if (n) uniqueQb.add(n);
    }
  }
  for (const d of stgLive) {
    const docId = d.name.split('/').pop();
    const arr = liveDocUpdates.get(docId) || parseDocArr(d).arr;
    for (const q of arr) {
      const n = stemNorm(q.question || q.question_en || '');
      if (n) uniqueLive.add(n);
    }
  }

  const allPracticeUnique = new Set([...uniqueSyl, ...uniqueTopic, ...uniqueQb]);

  const summary = {
    completedAt: new Date().toISOString(),
    liveTestBankResolvedCount: liveFixesApplied.length,
    liveFixesApplied,
    releasedModelMcqsTotal: sylModelIds.size,
    releasedArithmeticMcqsTotal: sylArithIds.size,
    unmatchedModelCount: unmatchedModels.length,
    unmatchedSample: unmatchedModels.slice(0, 15),
    uniqueCounts: {
      syllabusMCQs: uniqueSyl.size,
      topicMCQs: uniqueTopic.size,
      questionBank: uniqueQb.size,
      totalOpenPracticeUnique: allPracticeUnique.size,
      liveTestBankUnique: uniqueLive.size,
    },
  };

  fs.writeFileSync(path.join(SCRATCH_DIR, 'step2-release-summary.json'), JSON.stringify(summary, null, 2));
  console.log('\n=== STEP 2 RELEASE SUMMARY ===');
  console.log(`liveTestBank fixes applied: ${liveFixesApplied.length}/22`);
  console.log(`MODEL_QUESTIONs in syllabusMCQs: ${sylModelIds.size} / ${acceptedModels.length}`);
  console.log(`Deterministic Arithmetic in syllabusMCQs: ${sylArithIds.size} / 250`);
  console.log(`Unmatched MODEL_QUESTIONs (retained DRAFT): ${unmatchedModels.length}`);
  console.log(`Unique student-accessible practice (syllabusMCQs): ${uniqueSyl.size}`);
  console.log(`Total open practice unique: ${allPracticeUnique.size}`);
  console.log(`liveTestBank unique (FORMAL_EXAM_RESERVED): ${uniqueLive.size}`);
}

runWithWatchdog(main, 300_000).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
