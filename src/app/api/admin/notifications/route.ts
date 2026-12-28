import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { dispatchTransactionalNotification } from '@/lib/notifications/transactional';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false as const, status: 401, error: 'Administrator authentication required.' };
  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    const emailLower = String(decoded?.email || '').toLowerCase();
    const isAdmin = Boolean(
      decoded?.admin === true || (emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower))
    );
    if (!isAdmin) return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getFirebaseDb();
  const snap = await db.collection('notificationDispatches').orderBy('createdAt', 'desc').limit(100).get();
  const dispatches = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const summary = {
    total: dispatches.length,
    successful: dispatches.filter((d: any) => String(d.status).includes('DISPATCHED')).length,
    pending: dispatches.filter((d: any) => d.status === 'PENDING').length,
    failed: dispatches.filter((d: any) => d.status === 'FAILED').length,
  };
  return NextResponse.json({ dispatches, summary });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const db = getFirebaseDb();
  // Stage D restriction: force mock or sandbox mode; never real customer dispatch
  const mode = body?.mode === 'sandbox' ? 'sandbox' : 'mock';
  const result = await dispatchTransactionalNotification(db, {
    eventType: body?.eventType,
    channel: body?.channel,
    recipient: String(body?.recipient || ''),
    language: body?.language || 'en',
    idempotencyKey: String(body?.idempotencyKey || `mock-${Date.now()}`),
    consentGranted: Boolean(body?.consentGranted),
    variables: body?.variables || {},
    mode,
  });

  if (!result.ok) {
    return NextResponse.json({ code: result.code, error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
