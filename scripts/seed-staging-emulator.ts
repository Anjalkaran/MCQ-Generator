/**
 * Isolated Staging Emulator Seeder for Anjalkaran Academy 2.0.
 *
 * SAFETY GUARDRAILS:
 * - Strictly refuses to run unless FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set.
 * - Targets ONLY `demo-anjalkaran-staging`.
 * - Never hardcodes passwords in Git: reads STAGING_TEST_PASSWORD or generates a random password
 *   and saves it ONLY to gitignored `.staging-credentials.local`.
 */
import * as admin from 'firebase-admin';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error(
    'ABORTED: Refusing to seed without FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST set.'
  );
  process.exit(1);
}

admin.initializeApp({
  projectId: 'demo-anjalkaran-staging',
  storageBucket: 'demo-anjalkaran-staging.appspot.com',
});

const auth = admin.auth();
const db = admin.firestore();

const PASSWORD =
  process.env.STAGING_TEST_PASSWORD ||
  `Stg!${crypto.randomBytes(6).toString('base64url')}9`;

const now = new Date();
const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400 * 1000);

interface SyntheticAccount {
  uid: string;
  email: string;
  name: string;
  role: 'student' | 'admin' | 'reviewer';
  examCategory: 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B';
  subscribedCategory?: 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GROUP B';
  isPro: boolean;
  planTier: 'free' | 'pro' | 'premium';
  proValidUntil?: Date | null;
  preferredLanguage: 'English' | 'Tamil' | 'Hindi';
  totalExamsTaken: number;
  label: string;
}

const ACCOUNTS: SyntheticAccount[] = [
  {
    uid: 'stg-mts-free',
    email: 'mts.free@staging.anjalkaran.local',
    name: 'Karthik GDS (Free)',
    role: 'student',
    examCategory: 'MTS',
    isPro: false,
    planTier: 'free',
    preferredLanguage: 'English',
    totalExamsTaken: 0,
    label: '1. New MTS Free Student',
  },
  {
    uid: 'stg-mts-pro',
    email: 'mts.pro@staging.anjalkaran.local',
    name: 'Priya MTS Pro',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(25),
    preferredLanguage: 'English',
    totalExamsTaken: 6,
    label: '2. MTS Pro Student',
  },
  {
    uid: 'stg-postman-pro',
    email: 'postman.pro@staging.anjalkaran.local',
    name: 'Ramesh Postman Pro',
    role: 'student',
    examCategory: 'POSTMAN',
    subscribedCategory: 'POSTMAN',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(20),
    preferredLanguage: 'English',
    totalExamsTaken: 4,
    label: '3. Postman Pro Student',
  },
  {
    uid: 'stg-pa-pro',
    email: 'pa.pro@staging.anjalkaran.local',
    name: 'Anitha PA/SA Pro',
    role: 'student',
    examCategory: 'PA',
    subscribedCategory: 'PA',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(28),
    preferredLanguage: 'English',
    totalExamsTaken: 9,
    label: '4. PA/SA Pro Student',
  },
  {
    uid: 'stg-premium-video',
    email: 'premium.video@staging.anjalkaran.local',
    name: 'Suresh Premium',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'PA',
    isPro: true,
    planTier: 'premium',
    proValidUntil: daysFromNow(85),
    preferredLanguage: 'English',
    totalExamsTaken: 5,
    label: '5. Premium Student with Video Access',
  },
  {
    uid: 'stg-expired',
    email: 'expired.sub@staging.anjalkaran.local',
    name: 'Vignesh Expired',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(-7),
    preferredLanguage: 'English',
    totalExamsTaken: 11,
    label: '6. Expired Subscriber',
  },
  {
    uid: 'stg-exam-history',
    email: 'history.student@staging.anjalkaran.local',
    name: 'Deepa History',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(18),
    preferredLanguage: 'English',
    totalExamsTaken: 8,
    label: '7. Student with Existing Exam History',
  },
  {
    uid: 'stg-video-progress',
    email: 'video.progress@staging.anjalkaran.local',
    name: 'Manoj Video Learner',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'premium',
    proValidUntil: daysFromNow(45),
    preferredLanguage: 'English',
    totalExamsTaken: 2,
    label: '8. Student with Video Progress',
  },
  {
    uid: 'stg-tamil-student',
    email: 'tamil.student@staging.anjalkaran.local',
    name: 'செல்வம் (Tamil MTS)',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(22),
    preferredLanguage: 'Tamil',
    totalExamsTaken: 3,
    label: '9. Tamil Language Student',
  },
  {
    uid: 'stg-hindi-student',
    email: 'hindi.student@staging.anjalkaran.local',
    name: 'राजेश (Hindi MTS)',
    role: 'student',
    examCategory: 'MTS',
    subscribedCategory: 'MTS',
    isPro: true,
    planTier: 'pro',
    proValidUntil: daysFromNow(22),
    preferredLanguage: 'Hindi',
    totalExamsTaken: 3,
    label: '10. Hindi Language Student',
  },
  {
    uid: 'stg-admin',
    email: 'admin@anjalkaran.com',
    name: 'Staging Administrator',
    role: 'admin',
    examCategory: 'MTS',
    subscribedCategory: 'PA',
    isPro: true,
    planTier: 'premium',
    proValidUntil: daysFromNow(365),
    preferredLanguage: 'English',
    totalExamsTaken: 0,
    label: '11. Administrator',
  },
  {
    uid: 'stg-reviewer',
    email: 'reviewer@staging.anjalkaran.local',
    name: 'Academic Reviewer',
    role: 'reviewer',
    examCategory: 'PA',
    subscribedCategory: 'PA',
    isPro: true,
    planTier: 'premium',
    proValidUntil: daysFromNow(365),
    preferredLanguage: 'English',
    totalExamsTaken: 0,
    label: '12. Academic Reviewer',
  },
];

async function seed() {
  console.log('Seeding isolated staging emulator (demo-anjalkaran-staging)...');

  for (const acc of ACCOUNTS) {
    try {
      await auth.deleteUser(acc.uid);
    } catch {
      // User did not exist yet
    }
    await auth.createUser({
      uid: acc.uid,
      email: acc.email,
      password: PASSWORD,
      displayName: acc.name,
      emailVerified: true,
    });

    if (acc.role === 'admin') {
      await auth.setCustomUserClaims(acc.uid, { admin: true, role: 'admin' });
    } else if (acc.role === 'reviewer') {
      await auth.setCustomUserClaims(acc.uid, { reviewer: true, role: 'academic_reviewer' });
    }

    await db.collection('users').doc(acc.uid).set({
      uid: acc.uid,
      name: acc.name,
      email: acc.email,
      role: acc.role,
      examCategory: acc.examCategory,
      subscribedCategory: acc.subscribedCategory || null,
      isPro: acc.isPro,
      planTier: acc.planTier,
      proValidUntil: acc.proValidUntil || null,
      preferredLanguage: acc.preferredLanguage,
      totalExamsTaken: acc.totalExamsTaken,
      isSyntheticStagingFixture: true,
      createdAt: now,
      lastSeen: now,
    });
  }

  // Seed 6 Free Demonstration Classes (Academy-branded staging fixtures — NO unrelated entertainment IDs)
  const freeVideos = [
    { id: 'vid-free-1', title: 'Payment of Postage', description: 'PO Guide Part I — Payment of postage, stamps and stationery (Staging Fixture)', youtubeVideoId: 'stg-free-postage', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-2', title: 'Types of Post Offices and Business Hours', description: 'HO, SO, BO, Night Post Office rules (Staging Fixture)', youtubeVideoId: 'stg-free-po-types', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-3', title: 'Organizational Structure of Department of Posts', description: 'Postal Directorate, Circles, Regions, Divisions (Staging Fixture)', youtubeVideoId: 'stg-free-org', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-4', title: 'Post Office Savings Scheme — SSA, TD, KVP, NSC', description: 'POSB small savings schemes overview (Staging Fixture)', youtubeVideoId: 'stg-free-posb-1', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-5', title: 'Post Office Savings Schemes — RD, MIS, SCSS and PPF', description: 'POSB recurring & senior citizen schemes (Staging Fixture)', youtubeVideoId: 'stg-free-posb-2', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-6', title: 'Post Office Savings Scheme — SB', description: 'Post Office Savings Bank account rules (Staging Fixture)', youtubeVideoId: 'stg-free-posb-sb', examCategories: ['MTS', 'POSTMAN', 'PA'] },
  ];
  for (const v of freeVideos) {
    await db.collection('videoClasses').doc(v.id).set({ ...v, uploadedAt: now, isSyntheticStagingFixture: true });
  }

  // Seed Published Academy 2.0 Premium Lesson (B-MATH-EP001 linked to BODMAS) + 1 Incomplete Draft (Regression Fixture)
  await db.collection('lessons').doc('lesson-b-math-ep001').set({
    id: 'lesson-b-math-ep001',
    episodeId: 'B-MATH-EP001',
    title: 'BODMAS & Simplification — Fast Exam Shortcuts',
    description: 'Step-by-step arithmetic shortcuts for MTS and Postman Part B questions.',
    examCategories: ['MTS', 'POSTMAN', 'PA'],
    subjectName: 'Basic Arithmetic',
    topicId: 'MTS-PB-S2-T1',
    topicName: 'BODMAS',
    accessTier: 'premium',
    status: 'PUBLISHED',
    variants: {
      English: {
        language: 'English',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-en',
        durationSeconds: 780,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS Rule Order', seconds: 0 },
          { id: 'c2', label: '02. Bracket Simplification Tricks', seconds: 210 },
          { id: 'c3', label: '03. Previous-Year MTS Questions', seconds: 480 },
        ],
      },
      Tamil: {
        language: 'Tamil',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-ta',
        durationSeconds: 820,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS விதிமுறைகள்', seconds: 0 },
          { id: 'c2', label: '02. அடைப்புக்குறி சுருக்குதல்', seconds: 230 },
          { id: 'c3', label: '03. முந்தைய ஆண்டு வினாக்கள்', seconds: 510 },
        ],
      },
      Hindi: {
        language: 'Hindi',
        provider: 'cloudflare_stream',
        providerAssetId: 'staging-b-math-ep001-hi',
        durationSeconds: 800,
        status: 'PUBLISHED',
        chapters: [
          { id: 'c1', label: '01. BODMAS नियम परिचय', seconds: 0 },
          { id: 'c2', label: '02. कोष्ठक सरलीकरण', seconds: 220 },
          { id: 'c3', label: '03. पिछले वर्ष के प्रश्न', seconds: 495 },
        ],
      },
    },
    isSyntheticStagingFixture: true,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });

  // Incomplete draft record (missing variants & examCategories) to verify Admin Video Library NEVER crashes
  await db.collection('lessons').doc('lesson-incomplete-draft').set({
    episodeId: 'DRAFT-INC-001',
    title: 'Incomplete Draft Lesson (Staging Regression Fixture)',
    status: 'DRAFT',
    isSyntheticStagingFixture: true,
  });

  // Seed Categories, Topics, Question Bank & Bookmarks so Admin KPIs, Study Materials & Bookmarks are populated
  const seedCategories = [
    { id: 'cat-po-guide-1', name: 'Post Office Guide Part I', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'cat-manual-v', name: 'Postal Manual Volume V', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'cat-arith', name: 'Basic Arithmetic', examCategories: ['MTS', 'POSTMAN', 'PA'] },
  ];
  for (const c of seedCategories) {
    await db.collection('categories').doc(c.id).set(c);
  }

  const seedTopics = [
    { id: 'MTS-PA-S1-T4', title: 'Payment of postage, stamps and stationery', description: 'PO Guide Part I rules', icon: 'Mail', categoryId: 'cat-po-guide-1', categoryName: 'Post Office Guide Part I', part: 'Part A', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'MTS-PA-S1-T11', title: 'Products and Services: POSB, PLI, RPLI, Mails', description: 'Departmental products', icon: 'Landmark', categoryId: 'cat-po-guide-1', categoryName: 'Post Office Guide Part I', part: 'Part A', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'MTS-PB-S2-T1', title: 'BODMAS', description: 'Order of operations and simplification', icon: 'Calculator', categoryId: 'cat-arith', categoryName: 'Basic Arithmetic', part: 'Part B', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'MTS-PB-S2-T2', title: 'Percentage', description: 'Percentage shortcuts', icon: 'Percent', categoryId: 'cat-arith', categoryName: 'Basic Arithmetic', part: 'Part B', examCategories: ['MTS', 'POSTMAN', 'PA'] },
  ];
  for (const t of seedTopics) {
    await db.collection('topics').doc(t.id).set(t);
  }

  await db.collection('questionBank').doc('qb-mts-2024-stg').set({
    examCategory: 'MTS',
    fileName: 'MTS_2024_Staging_Question_Bank.json',
    examYear: '2024',
    content: JSON.stringify([
      {
        questionId: 'qb-stg-1',
        question: '[Staging Fixture] What is the value of 15 + 12 ÷ 3 × 2?',
        options: ['23', '18', '27', '19'],
        correctAnswer: '23',
        explanation: 'By BODMAS: 12 ÷ 3 = 4; 4 × 2 = 8; 15 + 8 = 23.',
      },
      {
        questionId: 'qb-stg-2',
        question: '[Staging Fixture] Which manual defines RMS, HRO, and SRO terminology?',
        options: ['Postal Manual Volume V', 'PO Guide Part II', 'FHB Volume I', 'SB Order'],
        correctAnswer: 'Postal Manual Volume V',
        explanation: 'Postal Manual Volume V contains key departmental definitions.',
      },
    ]),
    uploadedAt: now,
    isSyntheticStagingFixture: true,
  });

  await db.collection('users').doc('stg-mts-pro').collection('bookmarks').doc('stg-bodmas-q1').set({
    id: 'stg-bodmas-q1',
    userId: 'stg-mts-pro',
    topicId: 'MTS-PB-S2-T1',
    question: {
      questionId: 'stg-bodmas-q1',
      question: '[Staging Fixture] Simplify: 6 + 4 × 2 - 1',
      options: ['13', '19', '14', '12'],
      correctAnswer: '13',
      explanation: 'Apply multiplication before addition and subtraction according to BODMAS.',
    },
    createdAt: now,
  });

  // Seed Study Materials (BODMAS + Payment of Postage + POSB)
  const materials = [
    {
      id: 'mat-bodmas-1',
      topicId: 'MTS-PB-S2-T1',
      topicName: 'BODMAS',
      fileName: 'BODMAS & Simplification — Quick Revision Notes (Staging Fixture)',
      fileType: 'html',
      examCategories: ['MTS', 'POSTMAN', 'PA'],
      subjectName: 'Basic Arithmetic',
      part: 'Part B',
      content: '<h2>BODMAS Rule (Order of Operations)</h2><p><strong>B</strong>rackets → <strong>O</strong>rders (powers &amp; roots) → <strong>D</strong>ivision &amp; <strong>M</strong>ultiplication (equal precedence, evaluated <strong>left-to-right</strong>) → <strong>A</strong>ddition &amp; <strong>S</strong>ubtraction (equal precedence, evaluated <strong>left-to-right</strong>).</p><p><strong>Equal-Precedence Rule:</strong> Division and Multiplication share the same priority — solve whichever appears first from left to right. Likewise, Addition and Subtraction share the same priority — solve left to right.</p><p><strong>Example 1:</strong> 12 + 6 ÷ 3 × 2 = 12 + 2 × 2 = 12 + 4 = <strong>16</strong>.</p><p><strong>Example 2:</strong> 20 − 8 + 3 = (20 − 8) + 3 = 12 + 3 = <strong>15</strong> (left to right, not 20 − 11).</p>',
      uploadedAt: now,
      isSyntheticStagingFixture: true,
    },
    {
      id: 'mat-postage-1',
      topicId: 'MTS-PA-S1-T4',
      topicName: 'Payment of postage, stamps and stationery',
      fileName: 'Payment of Postage & Franking Rules (Staging Fixture)',
      fileType: 'html',
      content: '<h2>Payment of Postage</h2><p>Postage may be prepaid via postage stamps, franking machine impressions, or cash in authorised offices.</p>',
      uploadedAt: now,
      isSyntheticStagingFixture: true,
    },
  ];
  for (const m of materials) {
    await db.collection('studyMaterials').doc(m.id).set(m);
    await db.collection('syllabusMaterials').doc(m.id).set(m);
  }

  // Seed Topic MCQs (BODMAS — 10 synthetic questions)
  const bodmasQuestions = Array.from({ length: 10 }, (_, idx) => ({
    questionId: `stg-bodmas-q${idx + 1}`,
    question: `[Staging Fixture] Simplify: ${(idx + 2) * 3} + ${idx + 4} × 2 - ${idx + 1}`,
    options: [
      String((idx + 2) * 3 + (idx + 4) * 2 - (idx + 1)),
      String((idx + 2) * 3 + (idx + 4) * 2),
      String((idx + 2) * 3 + (idx + 4)),
      String((idx + 2) * 4),
    ],
    correctAnswer: String((idx + 2) * 3 + (idx + 4) * 2 - (idx + 1)),
    explanation: 'Apply multiplication before addition and subtraction according to BODMAS.',
  }));
  await db.collection('syllabusMCQs').doc('mcq-bodmas-stg').set({
    topicId: 'MTS-PB-S2-T1',
    topicName: 'BODMAS',
    fileName: 'bodmas_staging_mcqs.json',
    content: JSON.stringify(bodmasQuestions),
    uploadedAt: now,
    isSyntheticStagingFixture: true,
  });

  // Seed Deterministic Formal Mock Examination for Stage 5 Mode Separation QA
  await db.collection('generatedQuizzes').doc('stg-formal-mock-mts-1').set({
    topic: {
      id: 'MTS-MOCK-1',
      title: 'MTS Formal Mock Examination (Staging)',
    },
    isMockTest: true,
    timeLimit: 3600,
    language: 'English',
    mcqs: [
      {
        questionId: 'fm-q1',
        topic: 'Basic Arithmetic',
        question: '[Staging Fixture] Evaluate left-to-right using BODMAS: 24 ÷ 6 × 2 + 5',
        options: ['13', '7', '17', '9'],
        correctAnswer: '13',
        solution: 'Division and multiplication have equal precedence (left-to-right): 24 ÷ 6 = 4; 4 × 2 = 8; 8 + 5 = 13.',
      },
      {
        questionId: 'fm-q2',
        topic: 'Post Office Guide Part I',
        question: '[Staging Fixture] Which Act replaced the Indian Post Office Act, 1898?',
        options: ['The Post Office Act, 2023', 'Postal Manual Vol V', 'POSB Act, 2020', 'Mail Services Act, 2022'],
        correctAnswer: 'The Post Office Act, 2023',
        solution: 'The Post Office Act, 2023 (Act No. 43 of 2023) took effect on 18 June 2024.',
      },
      {
        questionId: 'fm-q3',
        topic: 'Postal Manual Volume V',
        question: '[Staging Fixture] Which manual defines RMS, HRO, and SRO terminology?',
        options: ['Postal Manual Volume V', 'PO Guide Part II', 'FHB Volume I', 'SB Order'],
        correctAnswer: 'Postal Manual Volume V',
        solution: 'Postal Manual Volume V contains key departmental definitions.',
      },
    ],
    createdAt: now,
    isSyntheticStagingFixture: true,
  });

  // Seed Exam History (both `mcqHistory` and `examHistory`), Payments, Planner & Devices for realistic authenticated QA
  const hist1 = {
    userId: 'stg-mts-pro',
    topicId: 'MTS-PB-S2-T1',
    topicTitle: 'BODMAS',
    score: 7,
    totalQuestions: 10,
    questions: bodmasQuestions.map((q) => q.questionId),
    userAnswers: { 0: bodmasQuestions[0].correctAnswer, 1: '0', 2: '0', 3: '0' },
    takenAt: daysFromNow(-2),
    durationInSeconds: 245,
    language: 'English',
    isSyntheticStagingFixture: true,
  };
  await db.collection('examHistory').doc('hist-stg-1').set(hist1);
  await db.collection('mcqHistory').doc('hist-stg-1').set(hist1);

  const hist2 = {
    userId: 'stg-exam-history',
    topicId: 'MTS-PA-S1-T4',
    topicTitle: 'Payment of postage, stamps and stationery',
    score: 16,
    totalQuestions: 20,
    questions: ['q1', 'q2', 'q3', 'q4'],
    userAnswers: { 0: 'A', 1: 'B' },
    takenAt: daysFromNow(-1),
    durationInSeconds: 510,
    language: 'English',
    isSyntheticStagingFixture: true,
  };
  await db.collection('examHistory').doc('hist-stg-2').set(hist2);
  await db.collection('mcqHistory').doc('hist-stg-2').set(hist2);

  await db.collection('payments').doc('pay_stg_mts_pro_001').set({
    paymentId: 'pay_stg_mts_pro_001',
    orderId: 'order_stg_001',
    userId: 'stg-mts-pro',
    userName: 'Priya MTS Pro',
    planId: 'mts_monthly',
    planName: 'MTS Monthly Pro',
    amountInr: 99,
    currency: 'INR',
    status: 'verified',
    source: 'razorpay_sandbox',
    proValidUntil: daysFromNow(25).toISOString(),
    verifiedAt: daysFromNow(-5),
    isSyntheticStagingFixture: true,
  });

  await db.collection('users').doc('stg-mts-pro').collection('devices').doc('dev-android-01').set({
    deviceId: 'dev-android-01',
    deviceLabel: 'Android Chrome (Staging Fixture)',
    lastLessonId: 'lesson-b-math-ep001',
    examCategory: 'MTS',
    lastActiveAt: now,
  });

  const samplePlanner = {
    uid: 'stg-mts-pro',
    examCategory: 'MTS',
    planType: 'Standard Preparation',
    durationDays: 30,
    startDate: daysFromNow(-3),
    currentDay: 4,
    isCompleted: false,
    updatedAt: now,
    days: [
      {
        dayNumber: 4,
        isRestDay: false,
        topics: [
          { id: 'MTS-PA-S1-T4', name: 'Payment of postage, stamps and stationery', completed: true },
          { id: 'MTS-PB-S2-T1', name: 'BODMAS', completed: false },
          { id: 'MTS-PB-S2-T2', name: 'Percentage', completed: false },
        ],
      },
    ],
  };
  await db.collection('userPlanners').doc('stg-mts-pro').set(samplePlanner);
  await db.collection('users').doc('stg-mts-pro').collection('studyPlanner').doc('current').set(samplePlanner);

  // Save staging credentials ONLY to gitignored local file
  const credFile = path.join(process.cwd(), '.staging-credentials.local');
  const lines = [
    '# ISOLATED STAGING EMULATOR CREDENTIALS (GITIGNORED — NEVER COMMIT)',
    `STAGING_URL=http://localhost:9002`,
    `EMULATOR_UI=http://127.0.0.1:4000`,
    `SHARED_STAGING_PASSWORD=${PASSWORD}`,
    '',
    ...ACCOUNTS.map((a) => `${a.label} => ${a.email} (uid: ${a.uid})`),
  ];
  fs.writeFileSync(credFile, lines.join('\n') + '\n', 'utf8');
  console.log(`Seeded ${ACCOUNTS.length} synthetic staging accounts + fixtures.`);
  console.log('Staging credentials written to gitignored .staging-credentials.local');
}

seed().catch((err) => {
  console.error('Staging seed failed:', err);
  process.exit(1);
});
