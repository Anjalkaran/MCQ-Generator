import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const PROJECT_ID = 'anjalkaran-staging';
const A_EP001_ROOT = 'E:\\BRAG-Studio\\ANJALKARAN-ACADEMY\\FINAL-PRODUCTION\\A-EP001';
const ACCESS_FILE = path.join(process.cwd(), '.staging-cloud-access.local');

function getAccessToken() {
  return execSync('gcloud auth print-access-token', { encoding: 'utf8' }).trim();
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(toFirestoreValue) } };
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function setFirestoreDoc(token, docPath, data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-goog-user-project': PROJECT_ID,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore PATCH ${docPath} failed: HTTP ${res.status} ${txt.slice(0, 200)}`);
  }
}

async function upsertAuthUser(token, { uid, email, password, displayName }) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'x-goog-user-project': PROJECT_ID,
    'Content-Type': 'application/json',
  };
  // Try creating with specific localId first
  const createRes = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ localId: uid, email, password, displayName, emailVerified: true }),
  });
  if (createRes.ok) return uid;
  // If already exists, update password/displayName
  const lookupRes = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: [email] }),
  });
  const lookup = await lookupRes.json();
  const existingUid = lookup?.users?.[0]?.localId;
  if (existingUid) {
    await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ localId: existingUid, password, displayName, emailVerified: true }),
    });
    return existingUid;
  }
  throw new Error(`Failed to upsert Auth user ${email}`);
}

async function main() {
  const token = getAccessToken();

  // Generate or reuse staging account password (stored only in gitignored .staging-cloud-access.local)
  let existingAccess = fs.existsSync(ACCESS_FILE) ? fs.readFileSync(ACCESS_FILE, 'utf8') : '';
  let stagingPass = (existingAccess.match(/^STAGING_TEST_ACCOUNT_PASS=(.+)$/m) || [])[1]?.trim();
  if (!stagingPass) {
    stagingPass = 'Stg!' + crypto.randomBytes(9).toString('base64').replace(/[+/=]/g, '9') + '26';
    const addition = [
      '',
      '# Synthetic staging student & admin accounts (anjalkaran-staging ONLY)',
      `STAGING_TEST_ACCOUNT_PASS=${stagingPass}`,
      'STAGING_ADMIN_EMAIL=admin@anjalkaran.in',
      'STAGING_FREE_EMAIL=mts.free@staging.anjalkaran.local',
      'STAGING_PRO_EMAIL=mts.pro@staging.anjalkaran.local',
      'STAGING_PREMIUM_EMAIL=premium.video@staging.anjalkaran.local',
      'STAGING_EXPIRED_EMAIL=expired.user@staging.anjalkaran.local',
      'STAGING_TAMIL_EMAIL=tamil.student@staging.anjalkaran.local',
      'STAGING_HINDI_EMAIL=hindi.student@staging.anjalkaran.local',
    ].join('\n');
    fs.appendFileSync(ACCESS_FILE, addition + '\n', 'utf8');
  }

  const now = new Date();
  const futureDate = new Date(now.getTime() + 90 * 24 * 3600 * 1000);
  const expiredDate = new Date(now.getTime() - 10 * 24 * 3600 * 1000);

  // 1. Upsert Synthetic Staging Auth + Firestore Users
  const accounts = [
    { uid: 'stg-admin', email: 'admin@anjalkaran.in', displayName: 'Staging Admin', role: 'admin', isPro: true, planTier: 'premium', subscribedCategory: 'MTS', proValidUntil: futureDate, preferredLanguage: 'English' },
    { uid: 'stg-mts-free', email: 'mts.free@staging.anjalkaran.local', displayName: 'Arun Kumar (Free)', role: 'student', isPro: false, planTier: 'free', subscribedCategory: 'MTS', proValidUntil: null, preferredLanguage: 'English' },
    { uid: 'stg-mts-pro', email: 'mts.pro@staging.anjalkaran.local', displayName: 'Priya Sharma (Pro Test Series)', role: 'student', isPro: true, planTier: 'pro', subscribedCategory: 'MTS', proValidUntil: futureDate, preferredLanguage: 'English' },
    { uid: 'stg-premium-video', email: 'premium.video@staging.anjalkaran.local', displayName: 'Karthik Rajan (Premium)', role: 'student', isPro: true, planTier: 'premium', subscribedCategory: 'MTS', proValidUntil: futureDate, preferredLanguage: 'Tamil' },
    { uid: 'stg-expired', email: 'expired.user@staging.anjalkaran.local', displayName: 'Suresh Babu (Expired)', role: 'student', isPro: false, planTier: 'expired', subscribedCategory: 'MTS', proValidUntil: expiredDate, preferredLanguage: 'English' },
    { uid: 'stg-tamil', email: 'tamil.student@staging.anjalkaran.local', displayName: 'Meenakshi (Tamil Premium)', role: 'student', isPro: true, planTier: 'premium', subscribedCategory: 'MTS', proValidUntil: futureDate, preferredLanguage: 'Tamil' },
    { uid: 'stg-hindi', email: 'hindi.student@staging.anjalkaran.local', displayName: 'Rajesh Verma (Hindi Premium)', role: 'student', isPro: true, planTier: 'premium', subscribedCategory: 'MTS', proValidUntil: futureDate, preferredLanguage: 'Hindi' },
  ];

  for (const acc of accounts) {
    const actualUid = await upsertAuthUser(token, { uid: acc.uid, email: acc.email, password: stagingPass, displayName: acc.displayName });
    await setFirestoreDoc(token, `users/${actualUid}`, {
      uid: actualUid,
      email: acc.email,
      displayName: acc.displayName,
      role: acc.role,
      isPro: acc.isPro,
      planTier: acc.planTier,
      subscribedCategory: acc.subscribedCategory,
      selectedExam: acc.subscribedCategory,
      proValidUntil: acc.proValidUntil,
      preferredLanguage: acc.preferredLanguage,
      onboardingCompleted: true,
      isStagingFixture: true,
      createdAt: now,
      updatedAt: now,
    });
    console.log(`SEEDED USER: ${acc.email} (${acc.planTier})`);
  }

  // 2. Load Real A-EP001 Manifest & Per-Language Chapters + 60 Questions (180 entries)
  const manifest = JSON.parse(fs.readFileSync(path.join(A_EP001_ROOT, 'metadata', 'A_EP001_WEBSITE_MODULE.json'), 'utf8'));

  function mapChapters(langKey) {
    const raw = manifest.chapterTimestamps?.[langKey] || manifest.chapters || [];
    return raw.map((c, idx) => ({
      id: c.id || `CH${String(idx + 1).padStart(2, '0')}`,
      label: c.title || c.label || `Chapter ${idx + 1}`,
      seconds: Math.round(Number(c.startSec ?? c.startSeconds ?? c.seconds ?? 0)),
    }));
  }

  const trilingualVariants = {
    English: {
      language: 'English',
      provider: 'cloudflare_r2',
      providerAssetId: 'staging-pilot/a-ep001-en.mp4',
      subtitleAssetId: 'staging-pilot/subtitles/a-ep001-en.vtt',
      durationSeconds: 1820,
      status: 'PUBLISHED',
      chapters: mapChapters('en'),
    },
    Hindi: {
      language: 'Hindi',
      provider: 'cloudflare_r2',
      providerAssetId: 'staging-pilot/a-ep001-hi.mp4',
      subtitleAssetId: 'staging-pilot/subtitles/a-ep001-hi.vtt',
      durationSeconds: 1726,
      status: 'PUBLISHED',
      chapters: mapChapters('hi'),
    },
    Tamil: {
      language: 'Tamil',
      provider: 'cloudflare_r2',
      providerAssetId: 'staging-pilot/a-ep001-ta.mp4',
      subtitleAssetId: 'staging-pilot/subtitles/a-ep001-ta.vtt',
      durationSeconds: 1621,
      status: 'PUBLISHED',
      chapters: mapChapters('ta'),
    },
  };

  // 2A. Real A-EP001 kept STRICTLY as DRAFT (PENDING_FINAL_OWNER_PUBLICATION_APPROVAL)
  await setFirestoreDoc(token, 'lessons/lesson-a-ep001-draft', {
    id: 'lesson-a-ep001-draft',
    episodeId: 'A-EP001',
    title: manifest.titles?.en || 'Organisation and Administrative Structure of the Department of Posts',
    titleTa: manifest.titles?.ta || 'அஞ்சல் துறையின் நிர்வாக அமைப்பு மற்றும் அதிகாரப் படிநிலை',
    titleHi: manifest.titles?.hi || 'डाक विभाग का संगठन एवं प्रशासनिक संरचना',
    description: 'Complete trilingual A-EP001 Masterclass package (60 questions / 180 entries, 12 PDFs, 3 subtitles). Held in DRAFT pending final owner academic publication approval.',
    subjectId: 'po-guide-part-1',
    subjectName: 'Post Office Guide Part I',
    chapterName: 'Organisation of the Department of Posts',
    topicId: 'po-org-structure',
    topicName: 'Organisation of the Department of Posts',
    accessTier: 'premium',
    status: 'DRAFT',
    publicationStatus: 'PENDING_FINAL_OWNER_PUBLICATION_APPROVAL',
    ownerApprovalStatus: 'PENDING',
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    variants: trilingualVariants,
    pdfCount: 12,
    questionCount: 60,
    languageQuestionEntries: 180,
    updatedAt: now,
  });
  console.log('SEEDED REAL A-EP001 AS DRAFT (PENDING_FINAL_OWNER_PUBLICATION_APPROVAL)');

  // 2B. Separate Authorized Staging Test Lesson for Trilingual Playback Acceptance (PUBLISHED)
  await setFirestoreDoc(token, 'lessons/lesson-r2-trilingual-staging', {
    id: 'lesson-r2-trilingual-staging',
    episodeId: 'STG-R2-TRILINGUAL',
    title: 'Staging Trilingual R2 Acceptance — Department of Posts Organisation (EN / HI / TA)',
    titleTa: 'அஞ்சல் துறையின் நிர்வாக அமைப்பு — தமிழ் / ஆங்கிலம் / இந்தி (Staging)',
    titleHi: 'डाक विभाग का संगठन एवं प्रशासनिक संरचना (Staging)',
    description: 'Authorized staging acceptance lesson streaming live private Cloudflare R2 MP4s in English, Hindi, and Tamil. Real A-EP001 remains DRAFT.',
    subjectId: 'po-guide-part-1',
    subjectName: 'Post Office Guide Part I',
    chapterName: 'Organisation of the Department of Posts',
    topicId: 'po-org-structure',
    topicName: 'Organisation of the Department of Posts',
    accessTier: 'premium',
    status: 'PUBLISHED',
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    variants: trilingualVariants,
    isStagingFixture: true,
    updatedAt: now,
  });
  console.log('SEEDED PUBLISHED STAGING TRILINGUAL ACCEPTANCE LESSON (lesson-r2-trilingual-staging)');

  // 3. Seed 60 distinct academic questions (with EN/HI/TA entries) into `questions` collection (tagged DRAFT / staging)
  const qList = Array.isArray(manifest.questions) ? manifest.questions : [];
  let qSeeded = 0;
  for (const q of qList) {
    const qId = `a-ep001-${q.id || q.questionId || `Q${String(qSeeded + 1).padStart(2, '0')}`}`;
    await setFirestoreDoc(token, `questions/${qId}`, {
      id: qId,
      episodeId: 'A-EP001',
      topicId: 'po-org-structure',
      examCategories: ['MTS', 'POSTMAN', 'PA'],
      questionText: q.en?.question || q.question || '',
      questionTextTa: q.ta?.question || '',
      questionTextHi: q.hi?.question || '',
      options: q.en?.options || q.options || [],
      optionsTa: q.ta?.options || [],
      optionsHi: q.hi?.options || [],
      correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
      explanation: q.en?.explanation || q.explanation || '',
      explanationTa: q.ta?.explanation || '',
      explanationHi: q.hi?.explanation || '',
      provenance: q.provenance || 'MODEL_QUESTION',
      isMasterclassQuestion: qSeeded < 20,
      status: 'DRAFT',
      updatedAt: now,
    });
    qSeeded++;
  }
  console.log(`SEEDED ${qSeeded} A-EP001 QUESTIONS (${qSeeded * 3} trilingual entries) INTO CLOUD STAGING FIRESTORE`);

  // 4. Seed 12 A-EP001 Study Material Metadata Records into `study_materials`
  const pdfList = Array.isArray(manifest.pdfInventory) ? manifest.pdfInventory : (Array.isArray(manifest.pdfs) ? manifest.pdfs : []);
  let pdfSeeded = 0;
  for (const p of pdfList) {
    const docId = `a-ep001-pdf-${String(pdfSeeded + 1).padStart(2, '0')}`;
    await setFirestoreDoc(token, `study_materials/${docId}`, {
      id: docId,
      episodeId: 'A-EP001',
      title: typeof p === 'string' ? path.basename(p, '.pdf') : (p.title || p.fileName || docId),
      fileName: typeof p === 'string' ? path.basename(p) : (p.fileName || p.file || `${docId}.pdf`),
      language: typeof p === 'string' ? (p.includes('_TA') ? 'Tamil' : p.includes('_HI') ? 'Hindi' : 'English') : (p.language || 'English'),
      examCategories: ['MTS', 'POSTMAN', 'PA'],
      accessTier: 'premium',
      status: 'DRAFT',
      publicationStatus: 'PENDING_FINAL_OWNER_PUBLICATION_APPROVAL',
      updatedAt: now,
    });
    pdfSeeded++;
  }
  console.log(`SEEDED ${pdfSeeded} A-EP001 STUDY MATERIAL RECORDS`);
  console.log('CLOUD STAGING SEED COMPLETE (passwords saved only in gitignored .staging-cloud-access.local).');
}

main().catch((e) => {
  console.error('Cloud staging seed failed:', e);
  process.exit(1);
});
