import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { verifyPilotAccessFromRequest } from '@/lib/cutover/pilot-gate-server';

export const runtime = 'nodejs';

/**
 * Authenticated, user-scoped Video Classroom progress API.
 * Stores per-lesson progress under `users/{uid}/videoProgress/{lessonId}` using Admin SDK
 * so cross-device resume, exam/language tracking, and cross-account isolation are enforced server-side.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyPilotAccessFromRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, code: auth.code, error: auth.error }, { status: auth.status });
  }

  const db = getFirebaseDb();
  const snap = await db.collection('users').doc(auth.uid).collection('videoProgress').get();
  const progressByLesson: Record<string, any> = {};
  let lastWatched: any = null;

  for (const d of snap.docs) {
    const data = d.data() || {};
    progressByLesson[d.id] = {
      lessonId: d.id,
      seconds: Number(data.seconds || 0),
      completed: Boolean(data.completed),
      progressPct: Number(data.progressPct || 0),
      language: data.language || 'English',
      examCategory: data.examCategory || null,
      title: data.title || '',
      subjectName: data.subjectName || '',
      updatedAtMs: Number(data.updatedAtMs || 0),
    };
    if (!lastWatched || progressByLesson[d.id].updatedAtMs > lastWatched.updatedAtMs) {
      lastWatched = progressByLesson[d.id];
    }
  }

  return NextResponse.json({ ok: true, uid: auth.uid, progressByLesson, lastWatched });
}

export async function POST(req: NextRequest) {
  const auth = await verifyPilotAccessFromRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, code: auth.code, error: auth.error }, { status: auth.status });
  }

  const body = await req.json().catch(() => null);
  const lessonId = typeof body?.lessonId === 'string' ? body.lessonId.trim() : '';
  if (!lessonId || lessonId.length > 128 || lessonId.includes('/')) {
    return NextResponse.json({ ok: false, code: 'INVALID_LESSON_ID', error: 'Invalid lessonId.' }, { status: 400 });
  }

  const seconds = Math.max(0, Math.floor(Number(body?.seconds || 0)));
  const completed = Boolean(body?.completed);
  const progressPct = completed ? 100 : Math.min(99, Math.max(0, Math.round(Number(body?.progressPct || 0))));
  const language = typeof body?.language === 'string' ? body.language : 'English';
  const examCategory = typeof body?.examCategory === 'string' ? body.examCategory : null;
  const title = typeof body?.title === 'string' ? body.title.slice(0, 200) : '';
  const subjectName = typeof body?.subjectName === 'string' ? body.subjectName.slice(0, 120) : '';
  const updatedAtMs = Date.now();

  const db = getFirebaseDb();
  const ref = db.collection('users').doc(auth.uid).collection('videoProgress').doc(lessonId);
  await ref.set(
    {
      userId: auth.uid,
      lessonId,
      seconds,
      completed,
      progressPct,
      language,
      examCategory,
      title,
      subjectName,
      updatedAtMs,
      updatedAt: new Date(updatedAtMs).toISOString(),
    },
    { merge: true }
  );

  return NextResponse.json({ ok: true, uid: auth.uid, lessonId, seconds, completed, progressPct, updatedAtMs });
}
