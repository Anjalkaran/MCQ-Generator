import { NextRequest, NextResponse } from 'next/server';
import * as crypto from 'crypto';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { generateFull1000ReasoningBank } from '@/lib/reasoning/full-bank-generator';
import type { ReasoningExamItemPublic, ReasoningOption, ReasoningQuestionV2, SvgDiagramSpec } from '@/lib/reasoning/schema';

export const dynamic = 'force-dynamic';

/** Strips all nested answer-revealing/generator parameters (e.g. stepDeg, showSolution, solutionCell) before sending to exam client. */
function sanitizeDiagramForExam(spec?: SvgDiagramSpec): SvgDiagramSpec | undefined {
  if (!spec) return undefined;
  switch (spec.kind) {
    case 'rotation_series':
      return { kind: 'rotation_series', frames: spec.frames }; // stepDeg & showSolutionFrame stripped!
    case 'analogy_pair':
      return { kind: 'analogy_pair', a: spec.a, b: spec.b, c: spec.c }; // solutionD stripped!
    case 'mirror_prompt':
      return { kind: 'mirror_prompt', shape: spec.shape, angleDeg: spec.angleDeg, dotCorner: spec.dotCorner, axis: spec.axis }; // showSolution stripped!
    case 'figure_matrix':
      return { kind: 'figure_matrix', cells: spec.cells }; // solutionCell stripped!
    case 'figure_counting':
      return { kind: 'figure_counting', figureType: spec.figureType, n: spec.n, m: spec.m, levels: spec.levels }; // highlightSolution stripped!
    case 'dice_pair':
      return { kind: 'dice_pair', die1: spec.die1, die2: spec.die2 }; // solutionOppositePair stripped!
    case 'open_dice_net':
      return { kind: 'open_dice_net', faces: spec.faces }; // highlightPair stripped!
    case 'paper_fold':
      return { kind: 'paper_fold', punches: spec.punches, foldMode: spec.foldMode };
    default:
      return spec;
  }
}

function shuffleOptionsForAttempt(
  options: [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption],
  correctId: 'A' | 'B' | 'C' | 'D'
): {
  shuffled: [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption];
  shuffledCorrectId: 'A' | 'B' | 'C' | 'D';
  optionMap: Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
} {
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const labels: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  let shuffledCorrectId: 'A' | 'B' | 'C' | 'D' = 'A';
  const optionMap = {} as Record<'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'>;
  const shuffled = labels.map((newId, idx) => {
    const orig = arr[idx];
    optionMap[newId] = orig.id;
    if (orig.id === correctId) shuffledCorrectId = newId;
    return { ...orig, id: newId };
  }) as [ReasoningOption, ReasoningOption, ReasoningOption, ReasoningOption];
  return { shuffled, shuffledCorrectId, optionMap };
}

/**
 * Authenticated, Attempt-Bound Formal Examination Paper API.
 * Enforces Firebase ID Token auth, creates a server-owned attempt document with
 * per-attempt shuffled option keys, expiry timestamp, and zero nested answer leakage.
 */
export async function GET(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    const exam = (searchParams.get('exam') || 'PA').toUpperCase();
    const count = Math.min(50, Math.max(5, Number(searchParams.get('count') || 20)));
    const topic = searchParams.get('topic') || 'ALL';
    const difficulty = (searchParams.get('difficulty') || 'ALL').toUpperCase();

    const db = getFirebaseDb();
    let bank: ReasoningQuestionV2[] = [];
    try {
      const snap = await db.collection('reasoningV2').where('status', '==', 'PUBLISHED').limit(1200).get();
      bank = snap.docs.map((d) => ({ ...(d.data() as ReasoningQuestionV2), id: d.id }));
    } catch {
      bank = [];
    }
    if (bank.length === 0) bank = generateFull1000ReasoningBank();

    const filtered = bank.filter((q) => {
      if (exam !== 'ALL' && !q.examCategories.includes(exam as never)) return false;
      if (topic !== 'ALL' && q.topic !== topic) return false;
      if (difficulty !== 'ALL' && q.difficulty !== difficulty) return false;
      return true;
    });

    const step = Math.max(1, Math.floor(filtered.length / count));
    const selected: ReasoningQuestionV2[] = [];
    for (let i = 0; i < filtered.length && selected.length < count; i += step) {
      selected.push(filtered[i]);
    }

    const attemptId = `rsn-att-${crypto.randomUUID()}`;
    const now = Date.now();
    const expiresAt = new Date(now + 30 * 60 * 1000).toISOString();

    const answerKey: Record<string, { shuffledCorrectId: 'A' | 'B' | 'C' | 'D'; origCorrectId: 'A' | 'B' | 'C' | 'D'; version: number }> = {};
    const publicItems: ReasoningExamItemPublic[] = selected.map((q) => {
      const { shuffled, shuffledCorrectId } = shuffleOptionsForAttempt(q.options, q.correctOptionId);
      answerKey[q.id] = { shuffledCorrectId, origCorrectId: q.correctOptionId, version: q.version || 2 };
      const cleanDiagram = sanitizeDiagramForExam(q.questionDiagram);
      return {
        id: q.id,
        topic: q.topic,
        subtopic: q.subtopic,
        difficulty: q.difficulty,
        questionType: q.questionType,
        question: q.question,
        options: shuffled,
        ...(cleanDiagram ? { questionDiagram: cleanDiagram } : {}),
        provenance: q.provenance,
      };
    });

    await db.collection('reasoningExamAttempts').doc(attemptId).set({
      attemptId,
      userId: uid,
      exam,
      questionIds: selected.map((q) => q.id),
      answerKey,
      createdAt: new Date(now).toISOString(),
      expiresAt,
      submitted: false,
      submittedAt: null,
    });

    return NextResponse.json(
      {
        mode: 'FORMAL_EXAM',
        attemptId,
        exam,
        expiresAt,
        totalAvailableInBank: bank.length,
        questionCount: publicItems.length,
        items: publicItems,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create formal reasoning exam attempt' },
      { status: 500 }
    );
  }
}
