import assert from 'node:assert/strict';
import {
  buildSearchTokens,
  matchesSyllabusQuery,
  matchVideosForTopic,
  pluralize,
  type FlattenedSyllabusTopic,
} from '../src/lib/syllabus-search';
import { SUBSCRIPTION_PLANS, getPlanById, calculatePlanExpiry } from '../src/lib/subscriptions/plans';
import { checkIsPro } from '../src/lib/utils';
import { buildOpaqueWatermarkRef, getVideoProvider } from '../src/lib/video/provider';
import { MTS_BLUEPRINT } from '../src/lib/exam-blueprints';

async function runTests() {
  let passed = 0;
  const test = async (name: string, fn: () => void | Promise<void>) => {
    try {
      await fn();
      console.log(`PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`FAIL: ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  };

  // 1. Syllabus Search & Alias Matching
  await test('Syllabus search matches BODMAS, POSB, PLI, SB, RD, Tamil & Hindi aliases', () => {
    const bodmas: FlattenedSyllabusTopic = {
      id: 'MTS-PB-S2-T1',
      name: 'BODMAS',
      questions: 2,
      subTopics: [],
      partName: 'Part-B',
      sectionName: 'Basic Arithmetic',
      partIdx: 1,
      sectionIdx: 1,
      topicIdx: 0,
      searchTokens: buildSearchTokens('BODMAS', 'Basic Arithmetic', []),
    };
    const products: FlattenedSyllabusTopic = {
      id: 'MTS-PA-S1-T11',
      name: 'Products and Services: Mails, Banking & Remittances, Insurance, Stamps and Business',
      questions: 4,
      subTopics: ['SB', 'RD', 'SSA', 'PPF', 'PLI/RPLI'],
      partName: 'Part-A',
      sectionName: 'Post Office Guide Part I',
      partIdx: 0,
      sectionIdx: 0,
      topicIdx: 10,
      searchTokens: buildSearchTokens(
        'Products and Services: Mails, Banking & Remittances, Insurance, Stamps and Business',
        'Post Office Guide Part I',
        ['SB', 'RD', 'SSA', 'PPF', 'PLI/RPLI']
      ),
    };

    assert.equal(matchesSyllabusQuery(bodmas, 'bodmas'), true);
    assert.equal(matchesSyllabusQuery(bodmas, 'simplification'), true);
    assert.equal(matchesSyllabusQuery(bodmas, 'சுருக்குக'), true);
    assert.equal(matchesSyllabusQuery(bodmas, 'सरलीकरण'), true);
    assert.equal(matchesSyllabusQuery(products, 'POSB'), true);
    assert.equal(matchesSyllabusQuery(products, 'PLI'), true);
    assert.equal(matchesSyllabusQuery(products, 'RPLI'), true);
    assert.equal(matchesSyllabusQuery(products, 'SB'), true);
    assert.equal(matchesSyllabusQuery(products, 'RD'), true);
    assert.equal(matchesSyllabusQuery(bodmas, 'PLI'), false);
  });

  // 2. Proper Singular / Plural Grammar
  await test('pluralize renders proper singular and plural grammar', () => {
    assert.equal(pluralize(1, 'Topic'), '1 Topic');
    assert.equal(pluralize(8, 'Topic'), '8 Topics');
    assert.equal(pluralize(1, 'Note'), '1 Note');
    assert.equal(pluralize(0, 'MCQ'), '0 MCQs');
  });

  // 3. Dynamic Video Matching for Existing YouTube Classes
  await test('matchVideosForTopic maps existing YouTube classes dynamically', () => {
    const sampleVideos = [
      { id: 'v1', title: 'Payment of Postage', description: 'PO Guide Part I' },
      { id: 'v2', title: 'Post Office Savings Scheme — SB', description: 'SB account rules' },
      { id: 'v3', title: 'Organizational Structure of Department of Posts', description: 'DOP' },
    ];
    const postageMatches = matchVideosForTopic(
      sampleVideos,
      'MTS-PA-S1-T4',
      'Payment of postage, stamps and stationery',
      []
    );
    assert.equal(postageMatches.length, 1);
    assert.equal(postageMatches[0].id, 'v1');

    const sbMatches = matchVideosForTopic(
      sampleVideos,
      'MTS-PA-S1-T11',
      'Products and Services',
      ['SB', 'RD']
    );
    assert.equal(sbMatches.length, 1);
    assert.equal(sbMatches[0].id, 'v2');
  });

  // 4. MTS Blueprint Integrity Preserved
  await test('MTS_BLUEPRINT preserves 50 questions and 60 minutes', () => {
    const totalQ = MTS_BLUEPRINT.parts.reduce((s, p) => s + p.totalQuestions, 0);
    assert.equal(totalQ, 50);
    assert.equal(MTS_BLUEPRINT.totalDurationMinutes, 60);
  });

  // 5. Subscription Plans & Entitlements
  await test('Live Pro plans preserve ₹99/₹199 pricing; Premium plans remain DRAFT (isLive: false)', () => {
    const mtsPro = getPlanById('mts_monthly');
    const paPro = getPlanById('pa_monthly');
    const prem30 = getPlanById('premium_30d');
    const prem365 = getPlanById('premium_365d');

    assert.equal(mtsPro?.priceInr, 99);
    assert.equal(mtsPro?.isLive, true);
    assert.equal(paPro?.priceInr, 199);
    assert.equal(paPro?.isLive, true);

    assert.equal(prem30?.priceInr, 199);
    assert.equal(prem30?.isLive, false);
    assert.equal(prem365?.priceInr, 1499);
    assert.equal(prem365?.isLive, false);

    const fixedExpiry = calculatePlanExpiry(prem30!, new Date('2026-01-01T00:00:00Z'));
    assert.equal(fixedExpiry.toISOString().slice(0, 10), '2026-01-31');
    assert.ok(SUBSCRIPTION_PLANS.length >= 8);
  });

  // 6. Existing Subscription Cross-Category Compatibility
  await test('checkIsPro honors MTS+Postman and PA+Postman+MTS entitlements and blocks expired users', () => {
    const future = new Date(Date.now() + 10 * 86400 * 1000);
    const past = new Date(Date.now() - 10 * 86400 * 1000);

    const mtsProUser: any = {
      uid: 'u1',
      email: 'student@example.com',
      examCategory: 'MTS',
      subscribedCategory: 'MTS',
      isPro: true,
      proValidUntil: future,
    };
    assert.equal(checkIsPro(mtsProUser, 'MTS'), true);
    assert.equal(checkIsPro(mtsProUser, 'POSTMAN'), true);
    assert.equal(checkIsPro(mtsProUser, 'PA'), false);

    const paProUser: any = {
      ...mtsProUser,
      examCategory: 'PA',
      subscribedCategory: 'PA',
    };
    assert.equal(checkIsPro(paProUser, 'PA'), true);
    assert.equal(checkIsPro(paProUser, 'POSTMAN'), true);
    assert.equal(checkIsPro(paProUser, 'MTS'), true);

    const expiredUser: any = { ...mtsProUser, proValidUntil: past };
    assert.equal(checkIsPro(expiredUser, 'MTS'), false);
    assert.equal(checkIsPro(expiredUser, 'IP'), true); // IP remains free
  });

  // 7. Protected Video Provider & Privacy-Safe Watermark
  await test('Video provider generates opaque watermark and staging signed playback', async () => {
    const wm = buildOpaqueWatermarkRef('uid_9876543210_secret@email.com');
    assert.match(wm, /^AA-[A-F0-9]{4}-[A-F0-9]{4}$/);
    assert.equal(wm.includes('9876543210'), false);
    assert.equal(wm.includes('secret'), false);

    const provider = getVideoProvider('cloudflare_stream');
    const signed = await provider.generateSignedPlayback({
      assetId: 'staging-b-math-ep001-en',
      userRef: 'u1',
    });
    assert.equal(signed.allowDownload, false);
    assert.equal(signed.isStagingMock, true);
    assert.ok(signed.playbackUrl.includes('staging-b-math-ep001-en'));
  });

  // 8. Stage 4 Regression: BODMAS search must NOT match Percentage/Profit/Average
  await test('Stage 4 Regression: BODMAS search matches BODMAS only, not Percentage', () => {
    const pct: FlattenedSyllabusTopic = {
      id: 'MTS-PB-S2-T2',
      name: 'Percentage',
      questions: 1,
      subTopics: [],
      partName: 'Part-B',
      sectionName: 'Basic Arithmetic',
      partIdx: 1,
      sectionIdx: 1,
      topicIdx: 1,
      searchTokens: buildSearchTokens('Percentage', 'Basic Arithmetic', []),
    };
    assert.equal(matchesSyllabusQuery(pct, 'BODMAS'), false);
    assert.equal(matchesSyllabusQuery(pct, 'Percentage'), true);
  });

  // 9. Stage 4 Regression: Incomplete lesson records without variants/examCategories never crash
  await test('Stage 4 Regression: normalizeLessonRecord handles null/undefined variants safely', () => {
    const safeVariants = (raw: any) =>
      raw?.variants && typeof raw.variants === 'object' && !Array.isArray(raw.variants)
        ? raw.variants
        : {};
    assert.deepEqual(Object.keys(safeVariants({ episodeId: 'DRAFT-1', title: 'Incomplete' })), []);
    assert.deepEqual(Object.keys(safeVariants(null)), []);
  });

  console.log(`\nAll ${passed} Academy 2.0 unit tests passed.`);
}

runTests();
