import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { validateIndianDeliveryAddress } from '@/lib/bookstore/server';

export const runtime = 'nodejs';

async function authenticateCustomer(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  try {
    return await getFirebaseAuth().verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const decoded = await authenticateCustomer(req);
    if (!decoded) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

    const db = getFirebaseDb();
    const snap = await db.collection('users').doc(decoded.uid).collection('addresses').get();
    const addresses = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    return NextResponse.json({ addresses });
  } catch (error: any) {
    console.error('GET /api/bookstore/addresses error:', error);
    return NextResponse.json({ error: 'Unable to load saved addresses.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const decoded = await authenticateCustomer(req);
    if (!decoded) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

    const body = await req.json();
    const check = validateIndianDeliveryAddress(body);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const db = getFirebaseDb();
    const addrId = check.address.id || `addr_${Date.now().toString(36)}`;
    const payload = {
      ...check.address,
      id: addrId,
      updatedAt: new Date().toISOString(),
    };
    await db.collection('users').doc(decoded.uid).collection('addresses').doc(addrId).set(payload, { merge: true });
    return NextResponse.json({ address: payload });
  } catch (error: any) {
    console.error('POST /api/bookstore/addresses error:', error);
    return NextResponse.json({ error: 'Unable to save delivery address.' }, { status: 500 });
  }
}
