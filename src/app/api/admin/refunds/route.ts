import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { allocateNextInvoiceNumber } from '@/lib/tax/tax-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAdminUser(decoded: any): boolean {
  const emailLower = String(decoded?.email || '').toLowerCase();
  return Boolean(
    decoded?.admin === true || (emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower))
  );
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  let decoded: any;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: 'Invalid token.' }, { status: 401 });
  }

  const db = getFirebaseDb();
  if (isAdminUser(decoded)) {
    const snap = await db.collection('refundRequests').orderBy('createdAt', 'desc').limit(100).get();
    return NextResponse.json({ requests: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }

  const snap = await db.collection('refundRequests').where('userId', '==', decoded.uid).get();
  return NextResponse.json({ requests: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  let decoded: any;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: 'Invalid token.' }, { status: 401 });
  }

  const body = await req.json();
  const orderRef = String(body?.orderRef || '').trim();
  const requestType = body?.requestType === 'CANCELLATION' ? 'CANCELLATION' : 'REFUND';
  const reason = String(body?.reason || '').trim();
  const requestedAmountPaise = Math.max(0, Math.round(Number(body?.requestedAmountPaise || 0)));

  if (!orderRef || reason.length < 5) {
    return NextResponse.json({ error: 'orderRef and a valid reason are required.' }, { status: 400 });
  }

  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const docRef = db.collection('refundRequests').doc();
  const record = {
    orderRef,
    userId: decoded.uid,
    requestType,
    reason,
    requestedAmountPaise,
    status: 'PENDING_REVIEW',
    creditNoteNumber: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await docRef.set(record);
  return NextResponse.json({ ok: true, id: docRef.id, request: record }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  let decoded: any;
  try {
    decoded = await getFirebaseAuth().verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: 'Invalid token.' }, { status: 401 });
  }
  if (!isAdminUser(decoded)) {
    return NextResponse.json({ error: 'Forbidden: Administrator permissions required.' }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body?.id || '').trim();
  const action = String(body?.action || '');
  const approvedAmountPaise = Math.max(0, Math.round(Number(body?.approvedAmountPaise || 0)));
  const db = getFirebaseDb();
  const ref = db.collection('refundRequests').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return NextResponse.json({ error: 'Refund request not found.' }, { status: 404 });

  const nowIso = new Date().toISOString();
  if (action === 'reject') {
    await ref.update({ status: 'REJECTED', reviewedBy: decoded.email, reviewNote: String(body?.note || ''), updatedAt: nowIso });
    return NextResponse.json({ ok: true, status: 'REJECTED' });
  }

  if (action === 'approve' || action === 'mark_refunded_test') {
    const creditNoteNumber = await allocateNextInvoiceNumber(db, {
      financialYear: '2026-27',
      kind: 'CREDIT_NOTE',
      isTestMode: true,
    });
    const nextStatus = action === 'mark_refunded_test' ? 'REFUNDED_TEST_MODE' : 'APPROVED_PENDING_REFUND';
    await ref.update({
      status: nextStatus,
      approvedAmountPaise,
      creditNoteNumber,
      reviewedBy: decoded.email,
      restoreInventory: Boolean(body?.restoreInventory),
      updatedAt: nowIso,
    });
    return NextResponse.json({ ok: true, status: nextStatus, creditNoteNumber });
  }

  return NextResponse.json({ error: 'Invalid refund action.' }, { status: 400 });
}
