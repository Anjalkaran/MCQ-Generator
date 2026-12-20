import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { generateFull1000ReasoningBank } from '@/lib/reasoning/full-bank-generator';
import type { ReasoningQuestionV2 } from '@/lib/reasoning/schema';

export const dynamic = 'force-dynamic';

/**
 * Formal Examination Reasoning Server-Side Scoring API.
 * Evaluates student answers against authoritative server-side `reasoningV2` keys
 * and reveals full visual solutions ONLY after submission.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { answers?: Record<string, string> };
    const answers = body?.answers || {};
    const ids = Object.keys(answers);
    if (ids.length === 0 || ids.length > 100) {
      return NextResponse.json({ error: 'Provide between 1 and 100 question answers to score.' }, { status: 400 });
    }

    const byId = new Map<string, ReasoningQuestionV2>();
    try {
      const db = getFirebaseDb();
      const refs = ids.map((id) => db.collection('reasoningV2').doc(id));
      const docs = await db.getAll(...refs);
      for (const d of docs) {
        if (d.exists) byId.set(d.id, { ...(d.data() as ReasoningQuestionV2), id: d.id });
      }
    } catch {
      // Fallback to canonical generator if Admin SDK unavailable in local dev
    }

    if (byId.size < ids.length) {
      for (const q of generateFull1000ReasoningBank()) {
        if (!byId.has(q.id)) byId.set(q.id, q);
      }
    }

    let correctCount = 0;
    const breakdown = ids.map((id) => {
      const q = byId.get(id);
      const selectedOptionId = String(answers[id] || '').toUpperCase();
      if (!q) {
        return { id, found: false, isCorrect: false, selectedOptionId };
      }
      const isCorrect = selectedOptionId === q.correctOptionId;
      if (isCorrect) correctCount++;
      return {
        id: q.id,
        found: true,
        topic: q.topic,
        selectedOptionId,
        correctOptionId: q.correctOptionId,
        isCorrect,
        explanation: q.explanation,
        solutionSteps: q.solutionSteps,
        shortcut: q.shortcut || null,
        incorrectOptionAnalysis: q.incorrectOptionAnalysis,
        solutionDiagram: q.solutionDiagram || null,
        sourceReference: q.sourceReference,
      };
    });

    const total = breakdown.filter((b) => b.found).length;
    const accuracyPct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    return NextResponse.json(
      {
        mode: 'FORMAL_EXAM_RESULT',
        scoredServerSide: true,
        score: correctCount,
        total,
        accuracyPct,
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
