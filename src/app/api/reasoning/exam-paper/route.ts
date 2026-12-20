import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { generateFull1000ReasoningBank } from '@/lib/reasoning/full-bank-generator';
import type { ReasoningExamItemPublic, ReasoningQuestionV2 } from '@/lib/reasoning/schema';

export const dynamic = 'force-dynamic';

/**
 * Formal Examination Reasoning Paper API (Zero Pre-Submission Answer Leakage).
 * Strips correctOptionId, solutionDiagram, explanation, solutionSteps, shortcut,
 * incorrectOptionAnalysis, independentProof, and generatorFamily strictly server-side.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const exam = (searchParams.get('exam') || 'PA').toUpperCase();
    const count = Math.min(50, Math.max(5, Number(searchParams.get('count') || 20)));
    const topic = searchParams.get('topic') || 'ALL';
    const difficulty = (searchParams.get('difficulty') || 'ALL').toUpperCase();

    let bank: ReasoningQuestionV2[] = [];
    try {
      const db = getFirebaseDb();
      const snap = await db.collection('reasoningV2').where('status', '==', 'PUBLISHED').limit(1200).get();
      bank = snap.docs.map((d) => ({ ...(d.data() as ReasoningQuestionV2), id: d.id }));
    } catch {
      bank = [];
    }
    if (bank.length === 0) {
      bank = generateFull1000ReasoningBank();
    }

    const filtered = bank.filter((q) => {
      if (exam !== 'ALL' && !q.examCategories.includes(exam as never)) return false;
      if (topic !== 'ALL' && q.topic !== topic) return false;
      if (difficulty !== 'ALL' && q.difficulty !== difficulty) return false;
      return true;
    });

    // Deterministic spread across topics for balanced formal paper
    const step = Math.max(1, Math.floor(filtered.length / count));
    const selected: ReasoningQuestionV2[] = [];
    for (let i = 0; i < filtered.length && selected.length < count; i += step) {
      selected.push(filtered[i]);
    }

    // Strict allowlist projection — ZERO answer or solution fields in response
    const publicItems: ReasoningExamItemPublic[] = selected.map((q) => ({
      id: q.id,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      questionType: q.questionType,
      question: q.question,
      options: q.options,
      ...(q.questionDiagram ? { questionDiagram: q.questionDiagram } : {}),
      provenance: q.provenance,
    }));

    return NextResponse.json(
      {
        mode: 'FORMAL_EXAM',
        exam,
        totalAvailableInBank: bank.length,
        questionCount: publicItems.length,
        items: publicItems,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to build formal reasoning paper' },
      { status: 500 }
    );
  }
}
