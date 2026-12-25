import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { getCompetitiveTestRankings } from '@/lib/leaderboard/server-rankings';
import type { PurchasableExamCode } from '@/lib/subscriptions/course-catalog';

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
    const testId = String(searchParams.get('testId') || '').trim();
    const questionPaperId = String(searchParams.get('questionPaperId') || '').trim() || undefined;
    const rawExam = String(searchParams.get('exam') || '').toUpperCase();
    const examCategory: PurchasableExamCode | undefined =
      rawExam === 'MTS' || rawExam === 'POSTMAN' || rawExam === 'PA' ? rawExam : undefined;

    if (!testId) {
      return NextResponse.json({ error: 'testId is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const result = await getCompetitiveTestRankings({
      db,
      testId,
      questionPaperId,
      examCategory,
      viewerUid,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Competitive test leaderboard error:', error);
    return NextResponse.json({ error: 'Failed to load test rankings.' }, { status: 500 });
  }
}
