import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { resolveExamEntitlement } from '@/lib/subscriptions/entitlements';
import { verifyPilotAccessFromRequest } from '@/lib/cutover/pilot-gate-server';
import {
  checkProgressWriteRateLimit,
  resolveLessonDurationSeconds,
  mergeProgressState,
} from '@/lib/video/progress-guards';

export const runtime = 'nodejs';

/**
 * Authenticated, user-scoped Video Classroom progress API.
 * Enforces Firebase ID token auth, no UID spoofing, lesson existence & entitlement checks,
 * internal pilot isolation, duration bounds, write rate limiting, and monotonic/stale-safe merges.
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
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, code: 'INVALID_BODY', error: 'Invalid JSON payload.' }, { status: 400 });
  }

  // Prevent client-supplied UID override
  if (body.userId && body.userId !== auth.uid) {
    return NextResponse.json(
      { ok: false, code: 'SPOOFED_IDENTITY_DENIED', error: 'Authenticated user identity mismatch.' },
      { status: 403 }
    );
  }

  const lessonId = typeof body.lessonId === 'string' ? body.lessonId.trim() : '';
  if (!lessonId || lessonId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(lessonId)) {
    return NextResponse.json({ ok: false, code: 'INVALID_LESSON_ID', error: 'Invalid lessonId.' }, { status: 400 });
  }

  const rawSeconds = Number(body.seconds);
  if (!Number.isFinite(rawSeconds) || rawSeconds < 0 || rawSeconds > 14_400) {
    return NextResponse.json({ ok: false, code: 'INVALID_SECONDS', error: 'Playback seconds out of bounds.' }, { status: 400 });
  }

  const rateKey = `${auth.uid}:${req.headers.get('x-forwarded-for') || 'local'}`;
  const rate = checkProgressWriteRateLimit(rateKey);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec, error: 'Too many progress updates.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  const db = getFirebaseDb();
  const lessonSnap = await db.collection('lessons').doc(lessonId).get();
  if (!lessonSnap.exists) {
    return NextResponse.json({ ok: false, code: 'LESSON_NOT_FOUND', error: 'Requested lesson was not found.' }, { status: 404 });
  }
  const lessonData = lessonSnap.data() || {};

  const emailLower = String(auth.email || '').trim().toLowerCase();
  const isAdmin = ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower);

  // Internal pilot restriction
  if (lessonData.isInternalPilot === true || lessonData.pilotOnly === true) {
    const isPilotUser =
      isAdmin || auth.flags.pilotAllowlistEmails.map((e) => e.trim().toLowerCase()).includes(emailLower);
    if (!isPilotUser) {
      return NextResponse.json(
        { ok: false, code: 'PILOT_CONTENT_RESTRICTED', error: 'Internal pilot lesson is restricted.' },
        { status: 403 }
      );
    }
  }

  // Lesson publication & entitlement check
  if (!isAdmin && lessonData.status && lessonData.status !== 'PUBLISHED') {
    return NextResponse.json({ ok: false, code: 'LESSON_UNPUBLISHED', error: 'Lesson is not published.' }, { status: 403 });
  }
  if (!isAdmin && lessonData.accessTier === 'premium') {
    const userSnap = await db.collection('users').doc(auth.uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ ok: false, code: 'ACCOUNT_NOT_FOUND', error: 'Student account not found.' }, { status: 401 });
    }
    const userData = userSnap.data() || {};
    if (userData.disabled === true || userData.accountStatus === 'revoked') {
      return NextResponse.json({ ok: false, code: 'ACCOUNT_REVOKED', error: 'Account revoked.' }, { status: 403 });
    }
    const exams: string[] = Array.isArray(lessonData.examCategories) && lessonData.examCategories.length > 0
      ? lessonData.examCategories.map((e: any) => String(e).toUpperCase())
      : [String(lessonData.examCategory || 'MTS').toUpperCase()];
    const hasAccess = exams.some((ex) => resolveExamEntitlement(userData, ex).hasVideoAccess);
    if (!hasAccess) {
      return NextResponse.json({ ok: false, code: 'ENTITLEMENT_REQUIRED', error: 'Complete Course access required.' }, { status: 403 });
    }
  }

  const language = typeof body.language === 'string' && body.language.length <= 32 ? body.language : 'English';
  const maxDuration = resolveLessonDurationSeconds(lessonData, language);
  const clampedSeconds = Math.min(Math.floor(rawSeconds), maxDuration + 60);
  const completed = Boolean(body.completed);
  const computedPct = completed ? 100 : Math.min(99, Math.max(0, Math.round((clampedSeconds / maxDuration) * 100)));
  const clientUpdatedAtMs = typeof body.clientUpdatedAtMs === 'number' ? body.clientUpdatedAtMs : undefined;
  const nowMs = Date.now();

  const ref = db.collection('users').doc(auth.uid).collection('videoProgress').doc(lessonId);
  const merged = await db.runTransaction(async (tx) => {
    const existingSnap = await tx.get(ref);
    const existing = existingSnap.exists ? (existingSnap.data() as Record<string, any>) : null;
    const result = mergeProgressState(existing, {
      seconds: clampedSeconds,
      completed,
      progressPct: computedPct,
      clientUpdatedAtMs,
      nowMs,
    });
    if (!result.staleIgnored) {
      tx.set(
        ref,
        {
          userId: auth.uid,
          lessonId,
          seconds: result.seconds,
          completed: result.completed,
          progressPct: result.progressPct,
          language,
          examCategory: typeof body.examCategory === 'string' ? body.examCategory.slice(0, 24) : null,
          title: typeof lessonData.title === 'string' ? lessonData.title.slice(0, 200) : '',
          subjectName: typeof lessonData.subjectName === 'string' ? lessonData.subjectName.slice(0, 120) : '',
          updatedAtMs: result.updatedAtMs,
          updatedAt: new Date(result.updatedAtMs).toISOString(),
        },
        { merge: true }
      );
    }
    return result;
  });

  return NextResponse.json({
    ok: true,
    uid: auth.uid,
    lessonId,
    seconds: merged.seconds,
    completed: merged.completed,
    progressPct: merged.progressPct,
    updatedAtMs: merged.updatedAtMs,
    staleIgnored: merged.staleIgnored,
  });
}
