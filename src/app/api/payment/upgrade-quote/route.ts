import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { computeUpgradeQuote } from '@/lib/subscriptions/upgrades';
import { COURSE_PACKAGES } from '@/lib/subscriptions/course-catalog';

export const runtime = 'nodejs';

/**
 * Authenticated Student Upgrade Quote API.
 * Calculates server-authoritative Test Batch -> Complete Course upgrade credit & payable.
 */
export async function POST(req: NextRequest) {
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

    const body = await req.json();
    const targetPackageId = String(body?.targetPackageId || '').trim();
    const db = getFirebaseDb();

    if (targetPackageId) {
      const quote = await computeUpgradeQuote({ db, userId: decoded.uid, targetPackageId });
      return NextResponse.json(quote);
    }

    // Return quotes for all 7 Complete Course targets so UI can show eligible upgrade offers cleanly
    const completePackages = COURSE_PACKAGES.filter((p) => p.courseType === 'complete');
    const quotes = await Promise.all(
      completePackages.map((p) => computeUpgradeQuote({ db, userId: decoded.uid, targetPackageId: p.id }))
    );
    return NextResponse.json({ quotes });
  } catch (error: any) {
    console.error('Upgrade quote error:', error);
    return NextResponse.json({ error: 'Failed to compute upgrade quote.' }, { status: 500 });
  }
}
