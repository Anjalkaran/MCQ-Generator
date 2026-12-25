/**
 * Pure, Auditable Competitive & Practice Ranking Engine.
 *
 * - Practice Ranking Formula (Total = 1,000 pts, Version 2026.12.rank.v1):
 *     50% First-Attempt Accuracy (max 500 pts)
 *     30% Comparable Mock & Scheduled Test Performance (max 300 pts)
 *     10% Learning Consistency (active IST days normalized to period target, max 100 pts)
 *     10% Unique Question Completion (distinct first-attempt questions normalized, max 100 pts)
 * - Minimum Participation Thresholds prevent single-question 100% top ranks.
 * - Competitive Examination Ranking uses first eligible attempt only + deterministic tie-breaking.
 * - All period boundaries use Asia/Kolkata (IST, UTC+05:30).
 */

import { ADMIN_EMAILS } from '@/lib/constants';
import type { PurchasableExamCode } from '@/lib/subscriptions/course-catalog';

export const RANKING_FORMULA_VERSION = '2026.12.rank.v1';

export type RankingPeriod = 'weekly' | 'monthly' | 'all_time';

export const RANKING_WEIGHTS = {
  firstAttemptAccuracy: 0.5, // 50% (max 500 pts)
  mockAndScheduledTests: 0.3, // 30% (max 300 pts)
  learningConsistency: 0.1, // 10% (max 100 pts)
  uniqueQuestionCompletion: 0.1, // 10% (max 100 pts)
} as const;

export const PERIOD_TARGETS: Record<
  RankingPeriod,
  { minUniqueQuestions: number; minSessions: number; consistencyDaysTarget: number; uniqueQuestionsTarget: number }
> = {
  weekly: { minUniqueQuestions: 20, minSessions: 2, consistencyDaysTarget: 5, uniqueQuestionsTarget: 100 },
  monthly: { minUniqueQuestions: 50, minSessions: 5, consistencyDaysTarget: 15, uniqueQuestionsTarget: 300 },
  all_time: { minUniqueQuestions: 100, minSessions: 10, consistencyDaysTarget: 30, uniqueQuestionsTarget: 500 },
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toIstDate(d: Date): Date {
  return new Date(d.getTime() + IST_OFFSET_MS);
}

export function formatIstDayKey(d: Date): string {
  const ist = toIstDate(d);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getIstPeriodBounds(
  period: RankingPeriod,
  now = new Date()
): { periodKey: string; startUtc: Date; endUtc: Date } {
  if (period === 'all_time') {
    return {
      periodKey: 'ALL_TIME',
      startUtc: new Date('2025-01-01T00:00:00+05:30'),
      endUtc: new Date('2099-12-31T23:59:59+05:30'),
    };
  }

  const istNow = toIstDate(now);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();

  if (period === 'monthly') {
    const startIstMs = Date.UTC(year, month, 1, 0, 0, 0);
    const endIstMs = Date.UTC(year, month + 1, 1, 0, 0, 0) - 1;
    return {
      periodKey: `${year}-${String(month + 1).padStart(2, '0')}`,
      startUtc: new Date(startIstMs - IST_OFFSET_MS),
      endUtc: new Date(endIstMs - IST_OFFSET_MS),
    };
  }

  // Weekly (Monday 00:00 IST -> Sunday 23:59:59.999 IST)
  const dayOfWeek = istNow.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = (dayOfWeek + 6) % 7;
  const mondayDate = istNow.getUTCDate() - diffToMonday;
  const startIstMs = Date.UTC(year, month, mondayDate, 0, 0, 0);
  const endIstMs = startIstMs + 7 * 86_400_000 - 1;

  // ISO week label
  const thursday = new Date(startIstMs + 3 * 86_400_000);
  const jan1 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((thursday.getTime() - jan1.getTime()) / 86_400_000 + jan1.getUTCDay() + 1) / 7);
  return {
    periodKey: `${thursday.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    startUtc: new Date(startIstMs - IST_OFFSET_MS),
    endUtc: new Date(endIstMs - IST_OFFSET_MS),
  };
}

export function stemNorm(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 120);
}

/**
 * Privacy-safe public display name: never leaks email, phone, or employee ID.
 */
export function buildPublicDisplayName(user: Record<string, any> | undefined, uid: string): string {
  const custom = String(user?.publicDisplayName || '').trim();
  if (custom && !/@|\d{8,}/.test(custom)) {
    return custom.slice(0, 32);
  }
  const rawName = String(user?.name || '').trim();
  if (rawName && !/@|\d{8,}/.test(rawName)) {
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]} ${parts[1][0].toUpperCase()}.`.slice(0, 28);
    }
    return parts[0].slice(0, 28);
  }
  return `Candidate #${uid.slice(-4).toUpperCase()}`;
}

export function isExcludedFromPublicRanking(user: Record<string, any> | undefined): boolean {
  if (!user) return true;
  if (user.disabled === true || user.accountStatus === 'revoked') return true;
  if (user.isAdmin === true || user.role === 'admin') return true;
  if (user.isSyntheticQa === true || user.excludeFromLeaderboard === true) return true;
  const email = String(user.email || '').toLowerCase();
  if (email && (ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(email) || email === 'admin@anjalkaran.in')) return true;
  if (email.endsWith('@staging.anjalkaran.local') && user.includeInStagingQaRanking !== true) {
    // Allow explicit opt-in flag for staging QA verification accounts while excluding random synthetic probes
    return user.isQaProbe === true;
  }
  return false;
}

export interface NormalizedAttemptRecord {
  id: string;
  userId: string;
  examCategory: PurchasableExamCode;
  assessmentKey: string;
  isCompetitive: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  durationInSeconds: number;
  takenAt: Date;
  questionStems: string[];
  scoredServerSide: boolean;
  exceededDuration?: boolean;
}

export interface RankedPracticeEntry {
  userId: string;
  publicName: string;
  examCategory: PurchasableExamCode;
  rank: number;
  previousRank: number | null;
  rankMovement: number | null; // positive = moved up
  points: number; // 0..1000
  firstAttemptAccuracyPct: number;
  mockAccuracyPct: number | null; // null when 0 mock/scheduled tests taken
  activeDays: number;
  uniqueQuestionsCount: number;
  sessionsCount: number;
  eligible: boolean;
  eligibilityProgressText?: string;
}

export function computePracticeRankings(params: {
  attempts: NormalizedAttemptRecord[];
  usersById: Map<string, Record<string, any>>;
  examCategory: PurchasableExamCode;
  period: RankingPeriod;
  previousRanks?: Record<string, number>;
  now?: Date;
}): {
  ranked: RankedPracticeEntry[];
  allParticipants: Map<string, RankedPracticeEntry>;
  totalEligible: number;
} {
  const { attempts, usersById, examCategory, period, previousRanks = {}, now = new Date() } = params;
  const { startUtc, endUtc } = getIstPeriodBounds(period, now);
  const targets = PERIOD_TARGETS[period];

  // Filter to exam + period and sort chronologically so FIRST attempt per (userId, assessmentKey) wins
  const filtered = attempts
    .filter(
      (a) =>
        a.examCategory === examCategory &&
        a.totalQuestions > 0 &&
        a.takenAt >= startUtc &&
        a.takenAt <= endUtc &&
        !a.exceededDuration
    )
    .sort((a, b) => a.takenAt.getTime() - b.takenAt.getTime());

  const seenAssessmentByUser = new Map<string, Set<string>>();
  const perUser = new Map<
    string,
    {
      practiceCorrect: number;
      practiceTotal: number;
      mockCorrect: number;
      mockTotal: number;
      mockCount: number;
      days: Set<string>;
      uniqueStems: Set<string>;
      sessions: number;
    }
  >();

  for (const a of filtered) {
    if (!seenAssessmentByUser.has(a.userId)) seenAssessmentByUser.set(a.userId, new Set());
    const seen = seenAssessmentByUser.get(a.userId)!;
    // First-attempt-only restriction per assessmentKey
    if (seen.has(a.assessmentKey)) continue;
    seen.add(a.assessmentKey);

    if (!perUser.has(a.userId)) {
      perUser.set(a.userId, {
        practiceCorrect: 0,
        practiceTotal: 0,
        mockCorrect: 0,
        mockTotal: 0,
        mockCount: 0,
        days: new Set(),
        uniqueStems: new Set(),
        sessions: 0,
      });
    }
    const agg = perUser.get(a.userId)!;
    agg.sessions += 1;
    agg.days.add(formatIstDayKey(a.takenAt));

    // Deduplicate question stems per user so repeated identical questions cannot inflate score
    let newStemCount = 0;
    if (a.questionStems.length > 0) {
      for (const s of a.questionStems) {
        if (s && !agg.uniqueStems.has(s)) {
          agg.uniqueStems.add(s);
          newStemCount++;
        }
      }
    } else {
      // Fallback when historical record omitted question text
      for (let i = 0; i < a.totalQuestions; i++) {
        agg.uniqueStems.add(`${a.assessmentKey}::${i}`);
      }
      newStemCount = a.totalQuestions;
    }

    const effectiveCorrect = Math.min(a.correctCount, a.totalQuestions);
    if (a.isCompetitive) {
      agg.mockCorrect += effectiveCorrect;
      agg.mockTotal += a.totalQuestions;
      agg.mockCount += 1;
    }
    if (newStemCount > 0 || a.questionStems.length === 0) {
      agg.practiceCorrect += effectiveCorrect;
      agg.practiceTotal += a.totalQuestions;
    }
  }

  const allParticipants = new Map<string, RankedPracticeEntry>();
  const publicEligible: RankedPracticeEntry[] = [];

  for (const [uid, agg] of perUser.entries()) {
    const user = usersById.get(uid);
    if (!user || isExcludedFromPublicRanking(user)) continue;

    const firstAcc = agg.practiceTotal > 0 ? agg.practiceCorrect / agg.practiceTotal : 0;
    const mockAcc = agg.mockTotal > 0 ? agg.mockCorrect / agg.mockTotal : null;
    const consistencyNorm = Math.min(1, agg.days.size / targets.consistencyDaysTarget);
    const completionNorm = Math.min(1, agg.uniqueStems.size / targets.uniqueQuestionsTarget);

    const points = Math.round(
      1000 *
        (RANKING_WEIGHTS.firstAttemptAccuracy * firstAcc +
          RANKING_WEIGHTS.mockAndScheduledTests * (mockAcc ?? 0) +
          RANKING_WEIGHTS.learningConsistency * consistencyNorm +
          RANKING_WEIGHTS.uniqueQuestionCompletion * completionNorm)
    );

    const eligible =
      agg.uniqueStems.size >= targets.minUniqueQuestions && agg.sessions >= targets.minSessions;

    const entry: RankedPracticeEntry = {
      userId: uid,
      publicName: buildPublicDisplayName(user, uid),
      examCategory,
      rank: 0,
      previousRank: previousRanks[uid] ?? null,
      rankMovement: null,
      points,
      firstAttemptAccuracyPct: Number((firstAcc * 100).toFixed(1)),
      mockAccuracyPct: mockAcc !== null ? Number((mockAcc * 100).toFixed(1)) : null,
      activeDays: agg.days.size,
      uniqueQuestionsCount: agg.uniqueStems.size,
      sessionsCount: agg.sessions,
      eligible,
      ...(!eligible
        ? {
            eligibilityProgressText: `Need ${Math.max(0, targets.minUniqueQuestions - agg.uniqueStems.size)} more unique questions and ${Math.max(0, targets.minSessions - agg.sessions)} more sessions to qualify.`,
          }
        : {}),
    };

    allParticipants.set(uid, entry);
    if (eligible && user.rankingOptOut !== true) {
      publicEligible.push(entry);
    }
  }

  publicEligible.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.firstAttemptAccuracyPct !== a.firstAttemptAccuracyPct) {
      return b.firstAttemptAccuracyPct - a.firstAttemptAccuracyPct;
    }
    if (b.uniqueQuestionsCount !== a.uniqueQuestionsCount) {
      return b.uniqueQuestionsCount - a.uniqueQuestionsCount;
    }
    return a.userId.localeCompare(b.userId);
  });

  const ranked = publicEligible.map((e, idx) => {
    const r = idx + 1;
    const prev = e.previousRank;
    const rankedEntry = {
      ...e,
      rank: r,
      rankMovement: prev !== null ? prev - r : null,
    };
    allParticipants.set(e.userId, rankedEntry);
    return rankedEntry;
  });

  return { ranked, allParticipants, totalEligible: ranked.length };
}

export interface CompetitiveRankEntry {
  userId: string;
  publicName: string;
  examCategory: PurchasableExamCode;
  rank: number;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  wrongCount: number;
  durationInSeconds: number;
  percentile: number;
  scoredServerSide: boolean;
}

/**
 * Competitive Examination Ranking:
 * - First eligible attempt only per user
 * - Deterministic tie-breaking: score DESC -> accuracy DESC -> wrongCount ASC -> duration ASC -> takenAt ASC
 */
export function computeCompetitiveTestRankings(params: {
  attempts: NormalizedAttemptRecord[];
  usersById: Map<string, Record<string, any>>;
  examCategory?: PurchasableExamCode;
}): { ranked: CompetitiveRankEntry[]; allParticipants: Map<string, CompetitiveRankEntry>; totalParticipants: number } {
  const { attempts, usersById, examCategory } = params;
  const chronological = attempts
    .filter((a) => a.totalQuestions > 0 && !a.exceededDuration && (!examCategory || a.examCategory === examCategory))
    .sort((a, b) => a.takenAt.getTime() - b.takenAt.getTime());

  // First eligible attempt ONLY per user!
  const firstByUser = new Map<string, NormalizedAttemptRecord>();
  for (const a of chronological) {
    if (!firstByUser.has(a.userId)) {
      firstByUser.set(a.userId, a);
    }
  }

  const allParticipants = new Map<string, CompetitiveRankEntry>();
  const publicList: Array<CompetitiveRankEntry & { takenAtMs: number }> = [];

  for (const [uid, a] of firstByUser.entries()) {
    const user = usersById.get(uid);
    if (!user || isExcludedFromPublicRanking(user)) continue;

    const accuracyPct = Number(((a.correctCount / a.totalQuestions) * 100).toFixed(1));
    const entry: CompetitiveRankEntry & { takenAtMs: number } = {
      userId: uid,
      publicName: buildPublicDisplayName(user, uid),
      examCategory: a.examCategory,
      rank: 0,
      score: a.score,
      totalQuestions: a.totalQuestions,
      accuracyPct,
      wrongCount: a.wrongCount,
      durationInSeconds: a.durationInSeconds,
      percentile: 0,
      scoredServerSide: a.scoredServerSide,
      takenAtMs: a.takenAt.getTime(),
    };
    allParticipants.set(uid, entry);
    if (user.rankingOptOut !== true) {
      publicList.push(entry);
    }
  }

  publicList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracyPct !== a.accuracyPct) return b.accuracyPct - a.accuracyPct;
    if (a.wrongCount !== b.wrongCount) return a.wrongCount - b.wrongCount;
    if (a.durationInSeconds !== b.durationInSeconds) return a.durationInSeconds - b.durationInSeconds;
    return a.takenAtMs - b.takenAtMs;
  });

  const n = publicList.length;
  const ranked: CompetitiveRankEntry[] = publicList.map((e, idx) => {
    const r = idx + 1;
    const percentile = n >= 2 ? Number((((n - r) / (n - 1)) * 100).toFixed(1)) : 100;
    const { takenAtMs: _, ...clean } = { ...e, rank: r, percentile };
    allParticipants.set(e.userId, clean);
    return clean;
  });

  return { ranked, allParticipants, totalParticipants: n };
}
