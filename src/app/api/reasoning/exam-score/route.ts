import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { generateFull1000ReasoningBank } from '@/lib/reasoning/full-bank-generator';
import type { ReasoningQuestionV2 } from '@/lib/reasoning/schema';

export const dynamic = 'force-dynamic';

/**
 * Authenticated, Attempt-Bound Formal Examination Server-Side Scoring API.
 * Enforces:
 * - Firebase ID Token authentication & strict attempt ownership (userId === uid)
 * - Atomic single-use submission (duplicate submissions rejected with 409 Conflict)
 * - Server-controlled expiry check
 * - Strict rejection (400) of any questionId outside the server-assigned attempt
 * - Server-side scoring against per-attempt shuffled option keys + post-submission-only solutions
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!bearer) {
      return NextResponse.json({ error: 'Authentication required (Firebase Bearer token).' }, { status: 401 });
    }

    let uid = '';
    try {
      const decoded = await getFirebaseAuth().verifyIdToken(bearer);
      uid = decoded.uid;
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const body = (await req.json()) as { attemptId?: string; answers?: Record<string, string> };
    const attemptId = String(body?.attemptId || '').trim();
    const answers = body?.answers || {};
    if (!attemptId) {
      return NextResponse.json({ error: 'attemptId is required for formal exam submission.' }, { status: 400 });
    }

    const db = getFirebaseDb();
    const attRef = db.collection('reasoningExamAttempts').doc(attemptId);

    const txResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(attRef);
      if (!snap.exists) return { status: 404 as const, error: 'Exam attempt not found.' };
      const data = snap.data() as {
        userId: string;
        questionIds: string[];
        answerKey: Record<string, { shuffledCorrectId: 'A' | 'B' | 'C' | 'D'; origCorrectId: 'A' | 'B' | 'C' | 'D' }>;
        expiresAt: string;
        submitted: boolean;
      };

      if (data.userId !== uid) {
        return { status: 403 as const, error: 'Forbidden: attempt belongs to another user.' };
      }
      if (data.submitted) {
        return { status: 409 as const, error: 'Duplicate submission rejected: attempt already finalized.' };
      }
      const allowedIds = new Set(data.questionIds);
      const submittedIds = Object.keys(answers);
      const unauthorizedIds = submittedIds.filter((id) => !allowedIds.has(id));
      if (unauthorizedIds.length > 0) {
        return {
          status: 400 as const,
          error: `Rejected: question IDs outside assigned attempt (${unauthorizedIds.slice(0, 3).join(', ')}).`,
        };
      }
      if (Date.now() > new Date(data.expiresAt).getTime() + 60_000) {
        return { status: 410 as const, error: 'Attempt expired beyond allowed submission window.' };
      }

      let score = 0;
      for (const qid of data.questionIds) {
        const picked = String(answers[qid] || '').toUpperCase();
        if (picked && picked === data.answerKey[qid]?.shuffledCorrectId) score++;
      }

      tx.update(attRef, {
        submitted: true,
        submittedAt: new Date().toISOString(),
        submittedAnswers: answers,
        score,
        total: data.questionIds.length,
      });

      return { status: 200 as const, data, score };
    });

    if (txResult.status !== 200) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const { data, score } = txResult;
    const byId = new Map<string, ReasoningQuestionV2>();
    try {
      const refs = data.questionIds.map((id) => db.collection('reasoningV2').doc(id));
      const docs = await db.getAll(...refs);
      for (const d of docs) {
        if (d.exists) byId.set(d.id, { ...(d.data() as ReasoningQuestionV2), id: d.id });
      }
    } catch {
      // fallback
    }
    if (byId.size < data.questionIds.length) {
      for (const q of generateFull1000ReasoningBank()) {
        if (!byId.has(q.id)) byId.set(q.id, q);
      }
    }

    const breakdown = data.questionIds.map((id) => {
      const q = byId.get(id);
      const selectedOptionId = String(answers[id] || '').toUpperCase();
      const expected = data.answerKey[id]?.shuffledCorrectId;
      return {
        id,
        topic: q?.topic || '',
        selectedOptionId: selectedOptionId || null,
        correctOptionId: expected,
        isCorrect: Boolean(selectedOptionId && selectedOptionId === expected),
        explanation: q?.explanation || null,
        solutionSteps: q?.solutionSteps || [],
        shortcut: q?.shortcut || null,
        commonMistake: q?.commonMistake || null,
        incorrectOptionAnalysis: q?.incorrectOptionAnalysis || null,
        solutionDiagram: q?.solutionDiagram || null,
        sourceReference: q?.sourceReference || '',
      };
    });

    const total = data.questionIds.length;
    return NextResponse.json(
      {
        mode: 'FORMAL_EXAM_RESULT',
        attemptId,
        scoredServerSide: true,
        atomicFinalized: true,
        score,
        total,
        accuracyPct: total > 0 ? Math.round((score / total) * 100) : 0,
        breakdown,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server-side scoring failed' },
      { status: 500 }
    );
  }
}
