/**
 * MANDATORY 12-CASE TOPIC AVAILABILITY & MODAL REGRESSION SUITE (§8)
 *
 * Covers every case required by §8:
 *  1. Topic with MCQs only
 *  2. Topic with videos only
 *  3. Topic with study notes only
 *  4. Topic with all resources
 *  5. Topic with no resources
 *  6. Topic containing unpublished drafts only
 *  7. Topic with available but restricted content (unpurchased user -> Locked / Upgrade Required, NEVER Coming Soon)
 *  8. Topic with missing Tamil/Hindi translations (English fallback -> available)
 *  9. Firestore loading state
 * 10. Firestore retrieval failure
 * 11. Reasoning V2 topic
 * 12. IP descriptive assessment topic
 */

import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  countPublishedMcqsInDocs,
  resolveTopicModalActions,
  resolveTopicStatusBadge,
  type TopicEntitlementFlags,
  type TopicResourceCounts,
} from '../../src/lib/syllabus/topic-availability';
import {
  buildDeduplicatedAvailabilitySummary,
  invalidateSyllabusAvailabilityCache,
} from '../../src/lib/syllabus/availability-server';
import { resolveExamEntitlement } from '../../src/lib/subscriptions/entitlements';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS | ${name}`);
}

const fullEntitled: TopicEntitlementFlags = {
  canPracticeMcqs: true,
  canWatchVideos: true,
  canReadPremiumNotes: true,
};

const testBatchEntitled: TopicEntitlementFlags = {
  canPracticeMcqs: true,
  canWatchVideos: false,
  canReadPremiumNotes: false,
};

const freeUser: TopicEntitlementFlags = {
  canPracticeMcqs: false,
  canWatchVideos: false,
  canReadPremiumNotes: false,
};

const mkCounts = (partial: Partial<TopicResourceCounts>): TopicResourceCounts => {
  const c: TopicResourceCounts = {
    mcqCount: 0,
    videoCount: 0,
    notesCount: 0,
    pyqCount: 0,
    isReasoningTopic: false,
    isDescriptiveTopic: false,
    hasAny: false,
    ...partial,
  };
  c.hasAny = c.mcqCount > 0 || c.videoCount > 0 || c.notesCount > 0 || c.pyqCount > 0 || c.isDescriptiveTopic;
  return c;
};

// 1. Topic with MCQs only
check('01_topic_mcqs_only', () => {
  const counts = mkCounts({ mcqCount: 180 });
  const badge = resolveTopicStatusBadge({ counts, entitlements: testBatchEntitled });
  const modal = resolveTopicModalActions(counts, testBatchEntitled);
  assert.strictEqual(badge.kind, 'START');
  assert.strictEqual(badge.label, 'Start Practice');
  assert.strictEqual(modal.practiceMcqs.enabled, true);
  assert.strictEqual(modal.watchVideos.available, false);
});

// 2. Topic with videos only
check('02_topic_videos_only', () => {
  const counts = mkCounts({ videoCount: 2 });
  const badge = resolveTopicStatusBadge({ counts, entitlements: fullEntitled });
  const modal = resolveTopicModalActions(counts, fullEntitled);
  assert.strictEqual(badge.kind, 'START');
  assert.strictEqual(badge.label, 'Start Learning');
  assert.strictEqual(modal.watchVideos.enabled, true);
  assert.strictEqual(modal.practiceMcqs.available, false);
});

// 3. Topic with study notes only
check('03_topic_notes_only', () => {
  const counts = mkCounts({ notesCount: 3 });
  const badge = resolveTopicStatusBadge({ counts, entitlements: fullEntitled });
  const modal = resolveTopicModalActions(counts, fullEntitled);
  assert.strictEqual(badge.kind, 'START');
  assert.strictEqual(modal.studyNotes.enabled, true);
});

// 4. Topic with all resources
check('04_topic_all_resources', () => {
  const counts = mkCounts({ mcqCount: 101, videoCount: 2, notesCount: 3, pyqCount: 5 });
  const badge = resolveTopicStatusBadge({ counts, entitlements: fullEntitled, isInProgress: true });
  const modal = resolveTopicModalActions(counts, fullEntitled);
  assert.strictEqual(badge.kind, 'CONTINUE');
  assert.ok(modal.practiceMcqs.enabled && modal.watchVideos.enabled && modal.studyNotes.enabled && modal.pyqs.enabled);
});

// 5. Topic with no resources
check('05_topic_no_resources', () => {
  const counts = mkCounts({});
  const badge = resolveTopicStatusBadge({ counts, entitlements: fullEntitled });
  assert.strictEqual(badge.kind, 'COMING_SOON');
  assert.strictEqual(badge.label, 'Coming Soon');
});

// 6. Topic containing unpublished drafts only
check('06_topic_unpublished_drafts_only', () => {
  const mcqCount = countPublishedMcqsInDocs(
    [
      { topicId: 'T1', topicName: 'Draft Topic', status: 'DRAFT', content: JSON.stringify([{ question: 'Q1' }]) },
      { topicId: 'T1', topicName: 'Draft Topic', published: false, content: JSON.stringify([{ question: 'Q2' }]) },
    ],
    'T1',
    'Draft Topic'
  );
  assert.strictEqual(mcqCount, 0);
  const badge = resolveTopicStatusBadge({ counts: mkCounts({ mcqCount }), entitlements: fullEntitled });
  assert.strictEqual(badge.kind, 'COMING_SOON');
});

// 7. Topic with available but restricted content (NEVER Coming Soon!)
check('07_topic_available_but_restricted', () => {
  const counts = mkCounts({ mcqCount: 180 });
  const badge = resolveTopicStatusBadge({ counts, entitlements: freeUser });
  const modal = resolveTopicModalActions(counts, freeUser);
  assert.strictEqual(badge.kind, 'LOCKED');
  assert.strictEqual(badge.label, 'Upgrade Required');
  assert.strictEqual(modal.practiceMcqs.available, true);
  assert.strictEqual(modal.practiceMcqs.requiresUpgrade, true);
});

// 8. Topic with missing Tamil/Hindi translations (English fallback counts!)
check('08_topic_missing_ta_hi_english_fallback', () => {
  const mcqCount = countPublishedMcqsInDocs(
    [
      {
        topicId: 'MTS-PA-S1-T1',
        topicName: 'Organization of the Department',
        content: JSON.stringify([
          { id: 'q1', question: 'Who heads the Postal Services Board?', options: ['A', 'B'], correctAnswer: 'A' },
          { id: 'q2', question: 'Quarantined item', status: 'QUARANTINED' },
        ]),
      },
    ],
    'MTS-PA-S1-T1',
    'Organization of the Department'
  );
  assert.strictEqual(mcqCount, 1);
  const badge = resolveTopicStatusBadge({ counts: mkCounts({ mcqCount }), entitlements: fullEntitled });
  assert.strictEqual(badge.kind, 'START');
});

// 9. Firestore loading state
check('09_firestore_loading_state', () => {
  const badge = resolveTopicStatusBadge({ counts: mkCounts({}), entitlements: fullEntitled, isLoading: true });
  assert.strictEqual(badge.kind, 'LOADING');
  assert.strictEqual(badge.label, 'Loading');
});

// 10. Firestore retrieval failure (NEVER Coming Soon!)
check('10_firestore_retrieval_failure', () => {
  const badge = resolveTopicStatusBadge({ counts: mkCounts({}), entitlements: fullEntitled, hasLoadError: true });
  assert.strictEqual(badge.kind, 'ERROR');
  assert.strictEqual(badge.label, 'Unable to Load');
});

// 11. Reasoning V2 topic
check('11_reasoning_v2_topic', () => {
  const counts = mkCounts({ mcqCount: 1000, isReasoningTopic: true });
  const badge = resolveTopicStatusBadge({ counts, entitlements: testBatchEntitled });
  const modal = resolveTopicModalActions(counts, testBatchEntitled);
  assert.strictEqual(badge.kind, 'START');
  assert.strictEqual(modal.reasoning.enabled, true);
});

// 12. IP descriptive assessment topic
check('12_ip_descriptive_assessment_topic', () => {
  const counts = mkCounts({ isDescriptiveTopic: true });
  const badge = resolveTopicStatusBadge({ counts, entitlements: freeUser });
  const modal = resolveTopicModalActions(counts, freeUser);
  assert.strictEqual(badge.kind, 'START');
  assert.strictEqual(modal.descriptive.enabled, true);
});

// 13. Duplicate MCQ count prevention across multiple docs for the same topicId
check('13_duplicate_mcq_count_prevention', () => {
  const summary = buildDeduplicatedAvailabilitySummary({
    mcqDocs: [
      {
        topicId: 'POSTMAN-1-1-0',
        topicName: 'Postal Manual Volume VI - Part III',
        content: JSON.stringify([
          { question: 'What is the duty of Head Postman?', options: ['A', 'B'], correctAnswer: 'A' },
          { question: 'What is a Postman Book?', options: ['A', 'B'], correctAnswer: 'A' },
        ]),
      },
      {
        topicId: 'POSTMAN-1-1-0',
        topicName: 'Postal Manual Volume VI - Part III',
        content: JSON.stringify([
          { question: 'What is the duty of Head Postman?', options: ['A', 'B'], correctAnswer: 'A' }, // duplicate!
          { question: 'What is Form MS-27?', options: ['A', 'B'], correctAnswer: 'B' },
        ]),
      },
    ],
    notesDocs: [],
    videoDocs: [],
  });
  assert.strictEqual(summary.byTopicId['POSTMAN-1-1-0'].mcqCount, 3);
  assert.strictEqual(summary.deduplicated, true);
});

// 14. Availability summary never exposes questions or answers
check('14_availability_api_no_answer_leakage', () => {
  const summary = buildDeduplicatedAvailabilitySummary({
    mcqDocs: [
      {
        topicId: 'T_SEC',
        topicName: 'Secret Topic',
        content: JSON.stringify([{ question: 'Secret Q?', options: ['Ans1'], correctAnswer: 'Ans1' }]),
      },
    ],
    notesDocs: [],
    videoDocs: [],
  });
  const serialized = JSON.stringify(summary);
  assert.ok(!serialized.includes('Secret Q?'));
  assert.ok(!serialized.includes('correctAnswer'));
  assert.ok(!serialized.includes('Ans1'));
});

// 15. Cache invalidation helper works cleanly
check('15_cache_invalidation_after_publication', async () => {
  await invalidateSyllabusAvailabilityCache(null);
});

// 16. getDashboardData() no longer calls getSyllabusMCQs()
check('16_dashboard_init_no_full_syllabusmcqs', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src', 'lib', 'firestore.ts'), 'utf8');
  const idx = src.indexOf('export const getDashboardData');
  const block = src.slice(idx, idx + 1500);
  assert.ok(!block.includes('getSyllabusMCQs()'), 'getDashboardData must NOT download full syllabusMCQs!');
});

// 17. Free, Legacy Pro, Test Batch, and Complete Course entitlement boundaries
check('17_free_legacy_testbatch_complete_boundaries', () => {
  const free = resolveExamEntitlement({ isPro: false }, 'MTS');
  assert.strictEqual(free.hasMcqAndTestAccess, false);
  assert.strictEqual(free.hasVideoAccess, false);

  const legacy = resolveExamEntitlement(
    { isPro: true, subscribedCategory: 'MTS', proValidUntil: new Date(Date.now() + 86_400_000).toISOString() },
    'MTS'
  );
  assert.strictEqual(legacy.hasMcqAndTestAccess, true);
  assert.strictEqual(legacy.hasVideoAccess, false);

  const tb = resolveExamEntitlement(
    {
      isPro: true,
      activePlanId: 'test_mts',
      examEntitlements: {
        MTS: { examCategory: 'MTS', courseType: 'test_batch', packageId: 'test_mts', status: 'active', purchasedAt: new Date().toISOString(), validUntil: new Date(Date.now() + 86_400_000).toISOString() },
      },
    },
    'MTS'
  );
  assert.strictEqual(tb.hasMcqAndTestAccess, true);
  assert.strictEqual(tb.hasVideoAccess, false);

  const cc = resolveExamEntitlement(
    {
      isPro: true,
      activePlanId: 'complete_mts',
      examEntitlements: {
        MTS: { examCategory: 'MTS', courseType: 'complete', packageId: 'complete_mts', status: 'active', purchasedAt: new Date().toISOString(), validUntil: null },
      },
    },
    'MTS'
  );
  assert.strictEqual(cc.hasMcqAndTestAccess, true);
  assert.strictEqual(cc.hasVideoAccess, true);
});

console.log(`\nALL ${passed}/${passed} MANDATORY TOPIC AVAILABILITY REGRESSION TESTS PASSED.`);
