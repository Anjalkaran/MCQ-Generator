import type { Firestore } from 'firebase-admin/firestore';
import type { PurchasableExamCode } from '@/lib/subscriptions/course-catalog';
import {
  RANKING_FORMULA_VERSION,
  computeCompetitiveTestRankings,
  computePracticeRankings,
  getIstPeriodBounds,
  stemNorm,
  type NormalizedAttemptRecord,
  type RankingPeriod,
} from '@/lib/leaderboard/ranking-engine';

const SUMMARY_STALE_MS = 5 * 60 * 1000;

function parseDateSafe(val: any): Date {
  if (!val) return new Date(0);
  if (val instanceof Date) return val;
  if (typeof val?.toDate === 'function') return val.toDate();
  if (typeof val === 'object' && typeof val.seconds === 'number') return new Date(val.seconds * 1000);
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

function normalizeExamCode(cat?: string): PurchasableExamCode {
  const c = String(cat || '').trim().toUpperCase();
  if (c === 'POSTMAN' || c === 'MAIL GUARD' || c === 'MG') return 'POSTMAN';
  if (c === 'PA' || c === 'SA' || c === 'PA/SA') return 'PA';
  return 'MTS';
}

function docToNormalizedAttempt(
  id: string,
  d: Record<string, any>,
  fallbackUserExam: PurchasableExamCode
): NormalizedAttemptRecord {
  const totalQ = Number(d.totalQuestions || 0);
  const correctC = Number(d.correctCount ?? d.score ?? 0);
  const wrongC = Number(d.wrongCount ?? Math.max(0, totalQ - correctC));
  const rawQuestions = Array.isArray(d.questions) ? d.questions : [];
  const stems = rawQuestions.map((q: any) => stemNorm(typeof q === 'string' ? q : q?.question || ''));
  const isCompetitive = Boolean(d.isMockTest || d.liveTestId || d.weeklyTestId);
  const assessmentKey = String(
    d.liveTestId || d.weeklyTestId || d.questionPaperId || d.dailyTestId || d.topicId || d.quizId || id
  );

  return {
    id,
    userId: String(d.userId || ''),
    examCategory: d.examCategory ? normalizeExamCode(d.examCategory) : fallbackUserExam,
    assessmentKey,
    isCompetitive,
    score: Number(d.score || 0),
    correctCount: correctC,
    wrongCount: wrongC,
    totalQuestions: totalQ,
    durationInSeconds: Number(d.durationInSeconds || 0),
    takenAt: parseDateSafe(d.takenAt),
    questionStems: stems,
    scoredServerSide: Boolean(d.scoredServerSide),
    exceededDuration: Boolean(d.exceededDuration),
  };
}

async function fetchUsersMap(db: Firestore, userIds: string[]): Promise<Map<string, Record<string, any>>> {
  const map = new Map<string, Record<string, any>>();
  for (let i = 0; i < userIds.length; i += 100) {
    const chunk = userIds.slice(i, i + 100).map((id) => db.collection('users').doc(id));
    if (chunk.length === 0) continue;
    const snaps = await db.getAll(...chunk);
    for (const s of snaps) {
      if (s.exists) map.set(s.id, { uid: s.id, ...(s.data() || {}) });
    }
  }
  return map;
}

/**
 * Incrementally compute and cache `leaderboardSummaries/{exam}_{periodKey}` without deleting
 * historical period summaries.
 */
export async function refreshExamPeriodLeaderboard(
  db: Firestore,
  examCategory: PurchasableExamCode,
  period: RankingPeriod
) {
  const { periodKey, startUtc } = getIstPeriodBounds(period);
  const summaryId = `${examCategory}_${periodKey}`;
  const summaryRef = db.collection('leaderboardSummaries').doc(summaryId);
  const existingSnap = await summaryRef.get();
  const previousRanks: Record<string, number> = existingSnap.exists
    ? (existingSnap.data()?.currentRanks as Record<string, number>) || {}
    : {};

  const [mcqSnap, examSnap] = await Promise.all([
    db
      .collection('mcqHistory')
      .where('takenAt', '>=', startUtc)
      .select(
        'userId',
        'examCategory',
        'topicId',
        'liveTestId',
        'weeklyTestId',
        'dailyTestId',
        'questionPaperId',
        'isMockTest',
        'score',
        'correctCount',
        'wrongCount',
        'totalQuestions',
        'durationInSeconds',
        'takenAt',
        'questions',
        'scoredServerSide',
        'exceededDuration'
      )
      .limit(5000)
      .get(),
    db
      .collection('examHistory')
      .where('takenAt', '>=', startUtc)
      .select(
        'userId',
        'examCategory',
        'topicId',
        'quizId',
        'isMockTest',
        'score',
        'correctCount',
        'wrongCount',
        'totalQuestions',
        'durationInSeconds',
        'takenAt',
        'questions',
        'scoredServerSide',
        'exceededDuration'
      )
      .limit(5000)
      .get()
      .catch(() => null),
  ]);

  const rawDocs: Array<{ id: string; data: Record<string, any> }> = [];
  mcqSnap.docs.forEach((d) => rawDocs.push({ id: d.id, data: d.data() }));
  if (examSnap) {
    examSnap.docs.forEach((d) => rawDocs.push({ id: d.id, data: d.data() }));
  }

  const userIds = Array.from(new Set(rawDocs.map((r) => String(r.data.userId || '')).filter(Boolean)));
  const usersById = await fetchUsersMap(db, userIds);

  const attempts = rawDocs
    .map(({ id, data }) => {
      const u = usersById.get(String(data.userId || ''));
      return docToNormalizedAttempt(id, data, normalizeExamCode(u?.examCategory));
    })
    .filter((a) => a.userId && a.examCategory === examCategory);

  const { ranked, allParticipants, totalEligible } = computePracticeRankings({
    attempts,
    usersById,
    examCategory,
    period,
    previousRanks,
  });

  const currentRanks: Record<string, number> = {};
  for (const r of ranked) currentRanks[r.userId] = r.rank;

  const participantStats: Record<string, any> = {};
  for (const [uid, entry] of allParticipants.entries()) {
    participantStats[uid] = entry;
  }

  const payload = {
    summaryId,
    examCategory,
    period,
    periodKey,
    formulaVersion: RANKING_FORMULA_VERSION,
    totalEligibleParticipants: totalEligible,
    topEntries: ranked.slice(0, 100),
    currentRanks,
    participantStats,
    computedAt: new Date().toISOString(),
  };

  await summaryRef.set(payload, { merge: true });
  return payload;
}

export async function getLeaderboardSnapshot(params: {
  db: Firestore;
  examCategory: PurchasableExamCode;
  period: RankingPeriod;
  viewerUid?: string | null;
  page?: number;
  pageSize?: number;
}) {
  const { db, examCategory, period, viewerUid, page = 1, pageSize = 20 } = params;
  const { periodKey } = getIstPeriodBounds(period);
  const summaryId = `${examCategory}_${periodKey}`;
  const summaryRef = db.collection('leaderboardSummaries').doc(summaryId);
  const snap = await summaryRef.get();

  let data: any = snap.exists ? snap.data() : null;
  const computedMs = data?.computedAt ? new Date(data.computedAt).getTime() : 0;
  if (!data || Date.now() - computedMs > SUMMARY_STALE_MS) {
    data = await refreshExamPeriodLeaderboard(db, examCategory, period);
  }

  const allEntries: any[] = Array.isArray(data?.topEntries) ? data.topEntries : [];
  const start = Math.max(0, (page - 1) * pageSize);
  const pagedEntries = allEntries.slice(start, start + pageSize);

  let viewerSummary: any = null;
  if (viewerUid) {
    const userSnap = await db.collection('users').doc(viewerUid).get();
    const userData = userSnap.exists ? userSnap.data() || {} : {};
    const stats = data?.participantStats?.[viewerUid] || null;
    viewerSummary = {
      userId: viewerUid,
      rankingOptOut: Boolean(userData.rankingOptOut),
      publicDisplayName: userData.publicDisplayName || '',
      entry: stats,
    };
  }

  return {
    examCategory,
    period,
    periodKey,
    formulaVersion: data?.formulaVersion || RANKING_FORMULA_VERSION,
    totalEligibleParticipants: Number(data?.totalEligibleParticipants || 0),
    page,
    pageSize,
    entries: pagedEntries,
    viewerSummary,
    computedAt: data?.computedAt || new Date().toISOString(),
  };
}

/**
 * Competitive Test Ranking with premature-publication guard and first-attempt-only scoring.
 */
export async function getCompetitiveTestRankings(params: {
  db: Firestore;
  testId: string;
  questionPaperId?: string;
  examCategory?: PurchasableExamCode;
  viewerUid?: string | null;
}) {
  const { db, testId, questionPaperId, examCategory, viewerUid } = params;

  // Check premature publication before scheduled live test closure
  const liveSnap = await db.collection('live_tests').doc(testId).get().catch(() => null);
  if (liveSnap?.exists) {
    const lt = liveSnap.data() || {};
    const endTime = lt.endTime?.toDate ? lt.endTime.toDate() : lt.endTime ? new Date(lt.endTime) : null;
    if (endTime && !Number.isNaN(endTime.getTime()) && endTime > new Date() && lt.resultsPublished !== true) {
      return {
        published: false,
        reasonCode: 'RESULTS_PENDING_TEST_CLOSURE',
        closesAt: endTime.toISOString(),
        entries: [],
        totalParticipants: 0,
        viewerEntry: null,
      };
    }
  }

  const queries = [
    db.collection('mcqHistory').where('liveTestId', '==', testId).get(),
    db.collection('mcqHistory').where('weeklyTestId', '==', testId).get(),
    db.collection('mcqHistory').where('dailyTestId', '==', testId).get(),
    db.collection('examHistory').where('topicId', '==', testId).get().catch(() => null),
  ];
  if (questionPaperId) {
    queries.push(db.collection('mcqHistory').where('questionPaperId', '==', questionPaperId).get());
  }

  const snaps = await Promise.all(queries);
  const rawDocs: Array<{ id: string; data: Record<string, any> }> = [];
  const seenIds = new Set<string>();
  for (const s of snaps) {
    if (!s) continue;
    for (const d of s.docs) {
      if (!seenIds.has(d.id)) {
        seenIds.add(d.id);
        rawDocs.push({ id: d.id, data: d.data() });
      }
    }
  }

  if (rawDocs.length === 0) {
    return { published: true, entries: [], totalParticipants: 0, viewerEntry: null };
  }

  const userIds = Array.from(new Set(rawDocs.map((r) => String(r.data.userId || '')).filter(Boolean)));
  const usersById = await fetchUsersMap(db, userIds);
  const attempts = rawDocs.map(({ id, data }) => {
    const u = usersById.get(String(data.userId || ''));
    return docToNormalizedAttempt(id, data, normalizeExamCode(u?.examCategory));
  });

  const { ranked, allParticipants, totalParticipants } = computeCompetitiveTestRankings({
    attempts,
    usersById,
    examCategory,
  });

  return {
    published: true,
    entries: ranked.slice(0, 100),
    totalParticipants,
    viewerEntry: viewerUid ? allParticipants.get(viewerUid) || null : null,
  };
}
