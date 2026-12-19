import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { normalizeDate } from '@/lib/utils';

export const runtime = 'nodejs';

/**
 * Server-Authoritative Formal Examination Start API.
 * - Verifies student identity & course/subscription entitlement.
 * - Enforces attempt limits via `examAttempts/{uid}_{quizId}`.
 * - Strips `correctAnswer`, `solution`, `explanation`, and `elimination` from the
 *   returned payload so formal exam answer keys are NEVER exposed before submission.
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
    if (!quizId) {
      return NextResponse.json({ error: 'quizId is required.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const [quizSnap, userSnap] = await Promise.all([
      db.collection('generatedQuizzes').doc(quizId).get(),
      db.collection('users').doc(decoded.uid).get(),
    ]);

    if (!quizSnap.exists) {
      return NextResponse.json({ error: 'Examination not found.' }, { status: 404 });
    }

    const quizData = quizSnap.data() || {};
    const userData = userSnap.data() || {};
    const isAdmin =
      decoded?.admin === true ||
      Boolean(decoded?.email && ADMIN_EMAILS.includes(String(decoded.email).toLowerCase()));

    // Verify course/subscription entitlement for formal mock examinations
    if (!isAdmin && (quizData.isMockTest || quizData.requiresPro)) {
      const expiry = normalizeDate(userData.proValidUntil);
      const isExpired = Boolean(expiry && expiry <= new Date());
      const hasTestSeriesAccess = Boolean(userData.isPro || userData.planTier === 'premium') && !isExpired;
      if (!hasTestSeriesAccess || userData.disabled === true) {
        return NextResponse.json(
          {
            code: isExpired ? 'SUBSCRIPTION_EXPIRED' : 'ENTITLEMENT_REQUIRED',
            error: 'Active Pro — Test Series or Premium subscription is required for formal mock examinations.',
          },
          { status: 403 }
        );
      }
    }

    const attemptId = `${decoded.uid}_${quizId}`;
    const attemptRef = db.collection('examAttempts').doc(attemptId);
    const maxAttempts = Number(quizData.maxAttempts || 1);
    const timeLimitSec = Math.max(60, Number(quizData.timeLimit || 3600));

    const attemptState = await db.runTransaction(async (tx) => {
      const snap = await tx.get(attemptRef);
      const nowMs = Date.now();
      if (snap.exists) {
        const existing = snap.data() || {};
        if (existing.status === 'SUBMITTED' && (existing.attemptNumber || 1) >= maxAttempts) {
          return { blocked: true, code: 'ATTEMPT_LIMIT_REACHED' };
        }
        if (existing.status === 'IN_PROGRESS') {
          return {
            blocked: false,
            attemptId,
            startedAt: existing.startedAt,
            expiresAt: existing.expiresAt,
            resumed: true,
          };
        }
      }
      const startedAt = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + timeLimitSec * 1000).toISOString();
      tx.set(attemptRef, {
        attemptId,
        userId: decoded.uid,
        quizId,
        status: 'IN_PROGRESS',
        attemptNumber: snap.exists ? Number(snap.data()?.attemptNumber || 0) + 1 : 1,
        startedAt,
        expiresAt,
        timeLimitSeconds: timeLimitSec,
        createdAt: new Date(nowMs),
      });
      return { blocked: false, attemptId, startedAt, expiresAt, resumed: false };
    });

    if (attemptState.blocked) {
      return NextResponse.json(
        {
          code: attemptState.code,
          error: 'Maximum examination attempts reached for this formal mock test.',
        },
        { status: 409 }
      );
    }

    // Strip ALL answer keys and explanations before sending formal exam questions to the client!
    const rawMcqs: any[] = Array.isArray(quizData.mcqs) ? quizData.mcqs : [];
    const sanitizedQuestions = rawMcqs.map((q, idx) => ({
      index: idx,
      questionId: q.questionId || `q-${idx + 1}`,
      topic: q.topic || quizData.topic?.title || 'General',
      question: q.question,
      options: Array.isArray(q.options) ? q.options : [],
    }));

    return NextResponse.json({
      attemptId: attemptState.attemptId,
      quizId,
      topic: quizData.topic || { id: quizId, title: 'Formal Mock Examination' },
      isMockTest: Boolean(quizData.isMockTest),
      timeLimitSeconds: timeLimitSec,
      negativeMarkingPerWrong: Number(quizData.negativeMarkingPerWrong || 0),
      startedAt: attemptState.startedAt,
      expiresAt: attemptState.expiresAt,
      resumed: attemptState.resumed,
      questions: sanitizedQuestions,
      answerKeysStripped: true,
    });
  } catch (error: any) {
    console.error('Server-side exam start error:', error);
    return NextResponse.json({ error: 'Unable to start formal examination.' }, { status: 500 });
  }
}
