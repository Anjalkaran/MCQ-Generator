import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { getLeaderboardSnapshot } from '@/lib/leaderboard/server-rankings';
import type { PurchasableExamCode } from '@/lib/subscriptions/course-catalog';
import type { RankingPeriod } from '@/lib/leaderboard/ranking-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    let viewerUid: string | null = null;
    if (token) {
      try {
        const decoded = await getFirebaseAuth().verifyIdToken(token);
        viewerUid = decoded.uid;
      } catch {
        return NextResponse.json({ error: 'Invalid authentication token.' }, { status: 401 });
      }
    }

    const { searchParams } = new URL(req.url);
    const rawExam = String(searchParams.get('exam') || 'MTS').toUpperCase();
    if (rawExam === 'IP' || rawExam === 'GROUP B') {
      return NextResponse.json(
        { code: 'IP_RANKING_HOLD', error: 'Inspector of Posts competitive rankings are on hold.' },
        { status: 400 }
      );
    }
    const examCategory: PurchasableExamCode =
      rawExam === 'POSTMAN' ? 'POSTMAN' : rawExam === 'PA' ? 'PA' : 'MTS';

    const rawPeriod = String(searchParams.get('period') || 'weekly').toLowerCase();
    const period: RankingPeriod =
      rawPeriod === 'monthly' ? 'monthly' : rawPeriod === 'all_time' ? 'all_time' : 'weekly';

    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(50, Math.max(5, Number(searchParams.get('pageSize') || 20)));

    const db = getFirebaseDb();
    const snapshot = await getLeaderboardSnapshot({
      db,
      examCategory,
      period,
      viewerUid,
      page,
      pageSize,
    });

    return NextResponse.json(snapshot);
  } catch (error: any) {
    console.error('Leaderboard API error:', error);
    return NextResponse.json({ error: 'Failed to load leaderboard.' }, { status: 500 });
  }
}
