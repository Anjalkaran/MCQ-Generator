import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const db = getFirebaseDb();
    const snap = await db.collection('bookOrders').where('userId', '==', decoded.uid).get();
    const orders = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return NextResponse.json({ orders });
  } catch (error: any) {
    console.error('GET /api/bookstore/orders error:', error);
    return NextResponse.json({ error: 'Unable to load your orders.' }, { status: 500 });
  }
}
