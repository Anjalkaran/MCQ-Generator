import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { isBookstoreAdmin } from '@/lib/bookstore/server';
import { loadLaunchControlsAdmin } from '@/lib/launch-controls-server';
import { DEFAULT_LAUNCH_CONTROLS, type LaunchControlsConfig } from '@/lib/launch-controls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public/Student GET: returns current availability settings (zero PII).
 * Admin GET (?audit=1): also returns recent launch-control audit logs.
 */
export async function GET(req: NextRequest) {
  try {
    const db = getFirebaseDb();
    const controls = await loadLaunchControlsAdmin(db);

    const { searchParams } = new URL(req.url);
    if (searchParams.get('audit') === '1') {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      const decoded = await getFirebaseAuth().verifyIdToken(token);
      if (!isBookstoreAdmin(decoded)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

      const logsSnap = await db
        .collection('auditLogs')
        .where('action', '==', 'LAUNCH_CONTROLS_UPDATED')
        .get();
      const auditLogs = logsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a: any, b: any) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .slice(0, 20);

      return NextResponse.json({ controls, auditLogs });
    }

    return NextResponse.json({ controls });
  } catch (error: any) {
    console.error('GET /api/launch-controls error:', error);
    return NextResponse.json({ controls: DEFAULT_LAUNCH_CONTROLS });
  }
}

/**
 * Admin-only POST: updates availability settings and writes an immutable audit log.
 */
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return NextResponse.json({ error: 'Administrator authentication required.' }, { status: 401 });

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }
    if (!isBookstoreAdmin(decoded)) {
      return NextResponse.json({ error: 'Forbidden: Administrator permissions required.' }, { status: 403 });
    }

    const body = await req.json();
    const db = getFirebaseDb();
    const previous = await loadLaunchControlsAdmin(db);
    const nowIso = new Date().toISOString();
    const actor = decoded.email || decoded.uid;

    const nextControls: LaunchControlsConfig = {
      testBatch: body?.testBatch || previous.testBatch,
      completeCourse: body?.completeCourse || previous.completeCourse,
      printedBookInterest: body?.printedBookInterest || previous.printedBookInterest,
      printedBookSales: body?.printedBookSales || previous.printedBookSales,
      updatedAt: nowIso,
      updatedBy: actor,
    };

    await Promise.all([
      db.collection('platformConfig').doc('launchControls').set(nextControls, { merge: true }),
      // Sync book interest campaign flags so /book-request stays consistent
      db.collection('bookstoreConfig').doc('interestCampaigns').set(
        {
          MTS: nextControls.printedBookInterest.MTS === 'OPEN',
          POSTMAN: nextControls.printedBookInterest.POSTMAN === 'OPEN',
          PA: nextControls.printedBookInterest.PA === 'OPEN',
          updatedAt: nowIso,
        },
        { merge: true }
      ),
      db.collection('auditLogs').add({
        action: 'LAUNCH_CONTROLS_UPDATED',
        previous,
        next: nextControls,
        reason: String(body?.reason || 'Admin Launch Control update'),
        adminUid: decoded.uid,
        adminEmail: actor,
        updatedAt: nowIso,
        createdAt: new Date(),
      }),
    ]);

    return NextResponse.json({ controls: nextControls });
  } catch (error: any) {
    console.error('POST /api/launch-controls error:', error);
    return NextResponse.json({ error: 'Unable to update launch controls.' }, { status: 500 });
  }
}
