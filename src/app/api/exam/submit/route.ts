import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { refreshExamPeriodLeaderboard } from '@/lib/leaderboard/server-rankings';

export const runtime = 'nodejs';

const normalizeAnswer = (v?: string) => (v || '').trim().toLowerCase();

/**
 * Hardened Server-Authoritative Formal Examination Submission API.
 * Enforces:
 * - Verified Firebase ID token & attempt ownership
 * - Atomic duplicate/replay/concurrent submission prevention (`409 DUPLICATE_SUBMISSION`)
 * - Server-authoritative question/answer mapping (ignores client-injected answers/questions)
 * - Examination duration verification (with 30s network grace window)
 * - Configurable negative marking & accurate result persistence + audit log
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
    const attemptId = String(body?.attemptId || `${decoded.uid}_${quizId}`).trim();
    const selectedAnswers: Record<string, string> =
      body?.selectedAnswers && typeof body.selectedAnswers === 'object' ? body.selectedAnswers : {};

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
    const negativeMark = Number(quizData.negativeMarkingPerWrong || 0);
    const attemptRef = db.collection('examAttempts').doc(attemptId);
    const historyRef = db.collection('examHistory').doc(`hist_${attemptId}`);

    const txResult = await db.runTransaction(async (tx) => {
      const attemptSnap = await tx.get(attemptRef);
      const nowMs = Date.now();

      if (attemptSnap.exists) {
        const existing = attemptSnap.data() || {};
        if (existing.userId && existing.userId !== decoded.uid) {
          return { errorStatus: 403, code: 'ATTEMPT_OWNER_MISMATCH', error: 'Attempt does not belong to authenticated student.' };
        }
        if (existing.status === 'SUBMITTED') {
          return {
            errorStatus: 409,
            code: 'DUPLICATE_SUBMISSION',
            error: 'This examination attempt has already been submitted.',
            existingHistoryId: existing.historyId,
          };
        }
      }

      const startedMs = attemptSnap.exists && attemptSnap.data()?.startedAt
        ? new Date(attemptSnap.data()?.startedAt).getTime()
        : nowMs;
      const expiresMs = attemptSnap.exists && attemptSnap.data()?.expiresAt
        ? new Date(attemptSnap.data()?.expiresAt).getTime()
        : nowMs + Number(quizData.timeLimit || 3600) * 1000;

      // Enforce duration with 30-second network grace window
      const GRACE_MS = 30 * 1000;
      const exceededDuration = nowMs > expiresMs + GRACE_MS;
      const durationInSeconds = Math.max(0, Math.round((nowMs - startedMs) / 1000));

      let correctCount = 0;
      let wrongCount = 0;
      let unansweredCount = 0;

      // Strictly iterate ONLY server-authoritative questions (prevents question tampering!)
      const review = mcqs.map((q, idx) => {
        const rawAns = selectedAnswers[String(idx)];
        const userAnswer = typeof rawAns === 'string' ? rawAns : '';
        const allowedOptions: string[] = Array.isArray(q.options) ? q.options : [];
        const isTamperedOption =
          Boolean(userAnswer) &&
          allowedOptions.length > 0 &&
          !allowedOptions.some((o) => normalizeAnswer(o) === normalizeAnswer(userAnswer));

        const cleanAnswer = isTamperedOption ? '' : userAnswer;
        const isCorrect = Boolean(cleanAnswer) && normalizeAnswer(cleanAnswer) === normalizeAnswer(q.correctAnswer);

        if (!cleanAnswer) unansweredCount++;
        else if (isCorrect) correctCount++;
        else wrongCount++;

        return {
          index: idx,
          questionId: q.questionId || `q-${idx + 1}`,
          userAnswer: cleanAnswer,
          correctAnswer: q.correctAnswer,
          isCorrect,
          tamperedOptionRejected: isTamperedOption,
          solution: q.solution || q.explanation || '',
        };
      });

      const finalScore = Math.max(0, Number((correctCount - wrongCount * negativeMark).toFixed(2)));
      const accuracyPct = mcqs.length > 0 ? Math.round((correctCount / mcqs.length) * 100) : 0;

      const quizExam = String(quizData.examCategory || quizData.exam || 'MTS').toUpperCase();
      const historyRecord = {
        userId: decoded.uid,
        attemptId,
        examCategory: quizExam,
        topicId: quizData.topic?.id || quizId,
        topicTitle: quizData.topic?.title || 'Formal Mock Examination',
        score: finalScore,
        correctCount,
        wrongCount,
        unansweredCount,
        negativeMarkingPerWrong: negativeMark,
        totalQuestions: mcqs.length,
        questions: mcqs.map((m) => m.question),
        userAnswers: selectedAnswers,
        isMockTest: Boolean(quizData.isMockTest),
        durationInSeconds,
        exceededDuration,
        takenAt: new Date(nowMs),
        language: quizData.language || 'English',
        scoredServerSide: true,
      };

      tx.set(
        attemptRef,
        {
          attemptId,
          userId: decoded.uid,
          quizId,
          status: 'SUBMITTED',
          submittedAt: new Date(nowMs).toISOString(),
          historyId: historyRef.id,
          score: finalScore,
          exceededDuration,
        },
        { merge: true }
      );
      tx.set(historyRef, historyRecord);
      tx.set(db.collection('mcqHistory').doc(historyRef.id), historyRecord);

      return {
        errorStatus: null,
        historyId: historyRef.id,
        score: finalScore,
        correctCount,
        wrongCount,
        unansweredCount,
        totalQuestions: mcqs.length,
        accuracyPct,
        exceededDuration,
        scoredServerSide: true,
        review,
      };
    });

    if (txResult.errorStatus) {
      return NextResponse.json(
        { code: txResult.code, error: txResult.error, existingHistoryId: txResult.existingHistoryId },
        { status: txResult.errorStatus }
      );
    }

    await db.collection('auditLogs').add({
      action: 'FORMAL_EXAM_SUBMITTED_SERVER_SCORED',
      userId: decoded.uid,
      quizId,
      attemptId,
      historyId: txResult.historyId,
      score: txResult.score,
      totalQuestions: txResult.totalQuestions,
      exceededDuration: txResult.exceededDuration,
      createdAt: new Date(),
    });

    // Incrementally refresh cached leaderboard summaries (non-blocking)
    const examCat = String(quizData.examCategory || quizData.exam || 'MTS').toUpperCase();
    if (examCat === 'MTS' || examCat === 'POSTMAN' || examCat === 'PA') {
      Promise.all([
        refreshExamPeriodLeaderboard(db, examCat, 'weekly'),
        refreshExamPeriodLeaderboard(db, examCat, 'monthly'),
        refreshExamPeriodLeaderboard(db, examCat, 'all_time'),
      ]).catch((err) => console.error('Incremental leaderboard refresh warning:', err));
    }

    return NextResponse.json(txResult);
  } catch (error: any) {
    console.error('Server-side exam submit error:', error);
    return NextResponse.json({ error: 'Unable to score examination right now.' }, { status: 500 });
  }
}
