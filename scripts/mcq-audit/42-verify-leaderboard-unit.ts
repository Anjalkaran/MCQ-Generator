/**
 * LEADERBOARD RANKING ENGINE UNIT & ANTI-MANIPULATION REGRESSION SUITE
 */

import * as assert from 'assert';
import {
  buildPublicDisplayName,
  computeCompetitiveTestRankings,
  computePracticeRankings,
  getIstPeriodBounds,
  isExcludedFromPublicRanking,
  type NormalizedAttemptRecord,
} from '../../src/lib/leaderboard/ranking-engine';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS | ${name}`);
}

// 1. Asia/Kolkata period boundaries
check('ist_period_boundaries', () => {
  const ref = new Date('2026-12-25T10:30:00+05:30');
  const wk = getIstPeriodBounds('weekly', ref);
  const mo = getIstPeriodBounds('monthly', ref);
  const all = getIstPeriodBounds('all_time', ref);
  assert.ok(wk.periodKey.startsWith('2026-W'));
  assert.strictEqual(mo.periodKey, '2026-12');
  assert.strictEqual(all.periodKey, 'ALL_TIME');
});

// 2. Exam isolation + min participation + first-attempt & duplicate-stem anti-farming
check('practice_ranking_anti_farming_and_exam_isolation', () => {
  const users = new Map<string, Record<string, any>>([
    ['stu_top', { uid: 'stu_top', name: 'Anbu Selvan', email: 'anbu@example.com', examCategory: 'MTS' }],
    ['stu_one_q', { uid: 'stu_one_q', name: 'Single Q', email: 'one@example.com', examCategory: 'MTS' }],
    ['stu_pa', { uid: 'stu_pa', name: 'PA Candidate', email: 'pa@example.com', examCategory: 'PA' }],
    ['adm', { uid: 'adm', name: 'Admin', email: 'admin@anjalkaran.com', examCategory: 'MTS' }],
    ['opt_out', { uid: 'opt_out', name: 'Private User', email: 'priv@example.com', examCategory: 'MTS', rankingOptOut: true }],
  ]);

  const now = new Date();
  const makeStems = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}_stem_${i}`);

  const attempts: NormalizedAttemptRecord[] = [
    // stu_top: 20 unique Qs across 2 sessions (18/20 = 90% first attempt) + 1 mock (8/10 = 80%)
    { id: 'a1', userId: 'stu_top', examCategory: 'MTS', assessmentKey: 't1', isCompetitive: false, score: 10, correctCount: 9, wrongCount: 1, totalQuestions: 10, durationInSeconds: 120, takenAt: new Date(now.getTime() - 3600_000), questionStems: makeStems('s1', 10), scoredServerSide: true },
    { id: 'a2', userId: 'stu_top', examCategory: 'MTS', assessmentKey: 't2', isCompetitive: true, score: 8, correctCount: 8, wrongCount: 2, totalQuestions: 10, durationInSeconds: 180, takenAt: new Date(now.getTime() - 1800_000), questionStems: makeStems('s2', 10), scoredServerSide: true },
    // Repeated attempt on t1 (10/10) MUST be ignored!
    { id: 'a1_rep', userId: 'stu_top', examCategory: 'MTS', assessmentKey: 't1', isCompetitive: false, score: 10, correctCount: 10, wrongCount: 0, totalQuestions: 10, durationInSeconds: 50, takenAt: now, questionStems: makeStems('s1', 10), scoredServerSide: true },

    // stu_one_q: 1 question 100% -> NOT eligible
    { id: 'b1', userId: 'stu_one_q', examCategory: 'MTS', assessmentKey: 't1', isCompetitive: false, score: 1, correctCount: 1, wrongCount: 0, totalQuestions: 1, durationInSeconds: 10, takenAt: now, questionStems: ['q_single'], scoredServerSide: true },

    // stu_pa: PA exam -> excluded from MTS leaderboard
    { id: 'c1', userId: 'stu_pa', examCategory: 'PA', assessmentKey: 'p1', isCompetitive: false, score: 20, correctCount: 20, wrongCount: 0, totalQuestions: 20, durationInSeconds: 100, takenAt: now, questionStems: makeStems('pa', 20), scoredServerSide: true },

    // admin -> excluded
    { id: 'd1', userId: 'adm', examCategory: 'MTS', assessmentKey: 't1', isCompetitive: false, score: 20, correctCount: 20, wrongCount: 0, totalQuestions: 20, durationInSeconds: 50, takenAt: now, questionStems: makeStems('adm', 20), scoredServerSide: true },

    // opt_out -> 20 unique Qs across 2 sessions -> excluded from public table, preserved in allParticipants!
    { id: 'e1', userId: 'opt_out', examCategory: 'MTS', assessmentKey: 't1', isCompetitive: false, score: 10, correctCount: 10, wrongCount: 0, totalQuestions: 10, durationInSeconds: 90, takenAt: new Date(now.getTime() - 2000_000), questionStems: makeStems('o1', 10), scoredServerSide: true },
    { id: 'e2', userId: 'opt_out', examCategory: 'MTS', assessmentKey: 't2', isCompetitive: false, score: 10, correctCount: 10, wrongCount: 0, totalQuestions: 10, durationInSeconds: 90, takenAt: now, questionStems: makeStems('o2', 10), scoredServerSide: true },
  ];

  const res = computePracticeRankings({ attempts, usersById: users, examCategory: 'MTS', period: 'weekly', now });
  assert.strictEqual(res.ranked.length, 1);
  assert.strictEqual(res.ranked[0].userId, 'stu_top');
  assert.strictEqual(res.ranked[0].publicName, 'Anbu S.');
  assert.strictEqual(res.ranked[0].firstAttemptAccuracyPct, 85); // (9+8)/20 = 85%, repeat 10/10 ignored!
  assert.strictEqual(res.allParticipants.get('stu_one_q')?.eligible, false);
  assert.strictEqual(res.allParticipants.has('stu_pa'), false);
  assert.strictEqual(res.allParticipants.has('adm'), false);
  assert.strictEqual(res.allParticipants.get('opt_out')?.eligible, true);
  assert.strictEqual(res.ranked.some((r) => r.userId === 'opt_out'), false);
});

// 3. Competitive ranking: first attempt only + tie-breaking + percentile
check('competitive_ranking_first_attempt_and_tie_break', () => {
  const users = new Map<string, Record<string, any>>([
    ['u1', { uid: 'u1', name: 'Ravi Kumar', examCategory: 'POSTMAN' }],
    ['u2', { uid: 'u2', name: 'Kavi Priya', examCategory: 'POSTMAN' }],
  ]);
  const t0 = new Date('2026-12-25T10:00:00Z');
  const attempts: NormalizedAttemptRecord[] = [
    // u1 first attempt: 18/20 in 600s; second attempt 20/20 MUST be ignored!
    { id: '1', userId: 'u1', examCategory: 'POSTMAN', assessmentKey: 'live_1', isCompetitive: true, score: 18, correctCount: 18, wrongCount: 2, totalQuestions: 20, durationInSeconds: 600, takenAt: t0, questionStems: [], scoredServerSide: true },
    { id: '2', userId: 'u1', examCategory: 'POSTMAN', assessmentKey: 'live_1', isCompetitive: true, score: 20, correctCount: 20, wrongCount: 0, totalQuestions: 20, durationInSeconds: 300, takenAt: new Date(t0.getTime() + 60_000), questionStems: [], scoredServerSide: true },
    // u2 first attempt: 18/20 in 450s -> wins tie-break on faster duration!
    { id: '3', userId: 'u2', examCategory: 'POSTMAN', assessmentKey: 'live_1', isCompetitive: true, score: 18, correctCount: 18, wrongCount: 2, totalQuestions: 20, durationInSeconds: 450, takenAt: new Date(t0.getTime() + 10_000), questionStems: [], scoredServerSide: true },
  ];
  const res = computeCompetitiveTestRankings({ attempts, usersById: users, examCategory: 'POSTMAN' });
  assert.strictEqual(res.ranked.length, 2);
  assert.strictEqual(res.ranked[0].userId, 'u2');
  assert.strictEqual(res.ranked[0].rank, 1);
  assert.strictEqual(res.ranked[0].percentile, 100);
  assert.strictEqual(res.ranked[1].userId, 'u1');
  assert.strictEqual(res.ranked[1].rank, 2);
  assert.strictEqual(res.ranked[1].percentile, 0);
});

// 4. Privacy & Admin/QA exclusion
check('privacy_alias_and_admin_qa_exclusion', () => {
  assert.strictEqual(buildPublicDisplayName({ name: 'test@example.com' }, 'uid_123456'), 'Candidate #3456');
  assert.strictEqual(buildPublicDisplayName({ publicDisplayName: 'PostalStar' }, 'uid_1'), 'PostalStar');
  assert.strictEqual(isExcludedFromPublicRanking({ email: 'admin@anjalkaran.in' }), true);
  assert.strictEqual(isExcludedFromPublicRanking({ email: 'x@y.com', isSyntheticQa: true }), true);
});

console.log(`\nALL ${passed}/${passed} LEADERBOARD UNIT TESTS PASSED.`);
