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

  // Seed 6 Free Demonstration YouTube Video Classes
  const freeVideos = [
    { id: 'vid-free-1', title: 'Payment of Postage', description: 'PO Guide Part I — Payment of postage, stamps and stationery (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-2', title: 'Types of Post Offices and Business Hours', description: 'HO, SO, BO, Night Post Office rules (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-3', title: 'Organizational Structure of Department of Posts', description: 'Postal Directorate, Circles, Regions, Divisions (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-4', title: 'Post Office Savings Scheme — SSA, TD, KVP, NSC', description: 'POSB small savings schemes overview (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-5', title: 'Post Office Savings Schemes — RD, MIS, SCSS and PPF', description: 'POSB recurring & senior citizen schemes (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
    { id: 'vid-free-6', title: 'Post Office Savings Scheme — SB', description: 'Post Office Savings Bank account rules (Staging Fixture)', youtubeVideoId: 'dQw4w9WgXcQ', examCategories: ['MTS', 'POSTMAN', 'PA'] },
  ];
  for (const v of freeVideos) {
    await db.collection('videoClasses').doc(v.id).set({ ...v, uploadedAt: now, isSyntheticStagingFixture: true });
  }

  // Seed Study Materials (BODMAS + Payment of Postage + POSB)
  const materials = [
    {
      id: 'mat-bodmas-1',
      topicId: 'MTS-PB-S2-T1',
      topicName: 'BODMAS',
      fileName: 'BODMAS & Simplification — Quick Revision Notes (Staging Fixture)',
      fileType: 'html',
      content: '<h2>BODMAS Rule</h2><p><strong>B</strong>rackets → <strong>O</strong>rders → <strong>D</strong>ivision → <strong>M</strong>ultiplication → <strong>A</strong>ddition → <strong>S</strong>ubtraction.</p><p>Example: 12 + 6 ÷ 3 × 2 = 12 + 2 × 2 = 16.</p>',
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
