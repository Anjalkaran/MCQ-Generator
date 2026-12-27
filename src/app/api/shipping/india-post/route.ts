import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import {
  bookIndiaPostShipment,
  DEFAULT_INDIA_POST_COD_CONFIG,
  mapIndiaPostEventToState,
  recordManualShipmentFallback,
  validatePinServiceability,
  type IndiaPostProductCode,
  type ShipmentState,
} from '@/lib/shipping/india-post';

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
  const snap = await db.collection('shipmentBookings').orderBy('updatedAt', 'desc').limit(100).get();
  const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const codTotalPaise = bookings
    .filter((b: any) => b.isCod && b.state === 'DELIVERED')
    .reduce((sum: number, b: any) => sum + Number(b.codAmountPaise || 0), 0);
  const codRemittedPaise = bookings
    .filter((b: any) => b.isCod && b.codRemitted === true)
    .reduce((sum: number, b: any) => sum + Number(b.codAmountPaise || 0), 0);

  return NextResponse.json({
    bookings,
    codReconciliation: {
      totalDeliveredCodPaise: codTotalPaise,
      remittedCodPaise: codRemittedPaise,
      pendingRemittancePaise: Math.max(0, codTotalPaise - codRemittedPaise),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const db = getFirebaseDb();
  const action = String(body?.action || '');

  if (action === 'check_serviceability') {
    const res = validatePinServiceability(String(body?.pinCode || ''), body?.restrictedPinCodes || []);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (action === 'book_sandbox') {
    const result = await bookIndiaPostShipment(db, {
      orderRef: String(body?.orderRef || ''),
      idempotencyKey: String(body?.idempotencyKey || ''),
      product: (body?.product || 'SPEED_POST') as IndiaPostProductCode,
      weightGrams: Number(body?.weightGrams || 0),
      dimensionsCm: body?.dimensionsCm,
      destinationPin: String(body?.destinationPin || ''),
      isCod: Boolean(body?.isCod),
      codAmountPaise: Number(body?.codAmountPaise || 0),
      mode: body?.mode === 'live' ? 'live' : 'sandbox',
      codConfig: body?.codConfig || DEFAULT_INDIA_POST_COD_CONFIG,
    });
    if (!result.ok) {
      return NextResponse.json({ code: result.code, error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  }

  if (action === 'manual_fallback') {
    const payload = await recordManualShipmentFallback(db, {
      orderRef: String(body?.orderRef || ''),
      articleNumber: String(body?.articleNumber || ''),
      product: (body?.product || 'REGISTERED_PARCEL') as IndiaPostProductCode,
      bookingDate: String(body?.bookingDate || new Date().toISOString().slice(0, 10)),
      shippingChargesPaise: Number(body?.shippingChargesPaise || 0),
      codAmountPaise: Number(body?.codAmountPaise || 0),
      receiptKey: body?.receiptKey,
      actorEmail: String(auth.decoded.email || 'admin'),
    });
    return NextResponse.json({ ok: true, booking: payload });
  }

  if (action === 'tracking_event') {
    const bookingId = String(body?.bookingId || '');
    const rawEventCode = String(body?.eventCode || '');
    const ref = db.collection('shipmentBookings').doc(bookingId);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ error: 'Shipment booking not found.' }, { status: 404 });
    const data = snap.data() as any;
    const mapped = mapIndiaPostEventToState(rawEventCode, (data.state || 'BOOKED') as ShipmentState);
    const nowIso = new Date().toISOString();
    const events = Array.isArray(data.events) ? data.events : [];
    events.push({ code: rawEventCode, state: mapped.state, unknownEvent: mapped.unknownEvent, at: nowIso });
    await ref.update({ state: mapped.state, events, updatedAt: nowIso });
    return NextResponse.json({ ok: true, state: mapped.state, unknownEvent: mapped.unknownEvent });
  }

  if (action === 'reconcile_cod') {
    const bookingId = String(body?.bookingId || '');
    const utr = String(body?.utr || '').trim();
    if (!bookingId || !utr) {
      return NextResponse.json({ error: 'bookingId and remittance UTR are required.' }, { status: 400 });
    }
    const ref = db.collection('shipmentBookings').doc(bookingId);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ error: 'Shipment booking not found.' }, { status: 404 });
    await ref.update({
      codRemitted: true,
      codRemittanceUtr: utr,
      codRemittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported shipping action.' }, { status: 400 });
}
