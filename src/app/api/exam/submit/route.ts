import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';

const normalizeAnswer = (v?: string) => (v || '').trim().toLowerCase();

/**
 * Server-Side Formal Examination Scoring API.
 * Scores submitted answers authoritatively on the server against Firestore `generatedQuizzes`
 * so formal mock exams do not have to trust client-computed scores or expose answers prematurely.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return NextResponse.json({ error: 'Authentication token is required.' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const body = await req.json();
    const quizId = String(body?.quizId || '').trim();
    const selectedAnswers: Record<string, string> = body?.selectedAnswers || {};
    const durationInSeconds = Math.max(0, Number(body?.durationInSeconds || 0));

    if (!quizId) {
      return NextResponse.json({ error: 'quizId is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const quizSnap = await db.collection('generatedQuizzes').doc(quizId).get();
    if (!quizSnap.exists) {
      return NextResponse.json({ error: 'Examination not found.' }, { status: 404 });
    }

    const quizData = quizSnap.data() || {};
    const mcqs: any[] = Array.isArray(quizData.mcqs) ? quizData.mcqs : [];

    let score = 0;
    const review = mcqs.map((q, idx) => {
      const userAnswer = selectedAnswers[String(idx)] || '';
      const isCorrect = normalizeAnswer(userAnswer) === normalizeAnswer(q.correctAnswer);
      if (isCorrect) score++;
      return {
        index: idx,
        questionId: q.questionId || `q-${idx + 1}`,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        solution: q.solution || q.explanation || '',
      };
    });

    const historyRecord = {
      userId: decoded.uid,
      topicId: quizData.topic?.id || quizId,
      topicTitle: quizData.topic?.title || 'Formal Mock Examination',
      score,
      totalQuestions: mcqs.length,
      questions: mcqs.map((m) => m.question),
      userAnswers: selectedAnswers,
      isMockTest: Boolean(quizData.isMockTest),
      durationInSeconds,
      takenAt: new Date(),
      language: quizData.language || 'English',
      scoredServerSide: true,
    };

    const ref = await db.collection('examHistory').add(historyRecord);
    await db.collection('mcqHistory').doc(ref.id).set(historyRecord);

    return NextResponse.json({
      historyId: ref.id,
      score,
      totalQuestions: mcqs.length,
      accuracyPct: mcqs.length > 0 ? Math.round((score / mcqs.length) * 100) : 0,
      scoredServerSide: true,
      review,
    });
  } catch (error: any) {
    console.error('Server-side exam submit error:', error);
    return NextResponse.json({ error: 'Unable to score examination right now.' }, { status: 500 });
  }
}
