import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { computeUpgradeQuote } from '@/lib/subscriptions/upgrades';
import { COURSE_PACKAGES, getCoursePackageById } from '@/lib/subscriptions/course-catalog';
import { loadLaunchControlsAdmin } from '@/lib/launch-controls-server';
import { getOfferingStatusForExams } from '@/lib/launch-controls';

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
    const launchControls = await loadLaunchControlsAdmin(db);

    const checkWithLaunchControl = async (pkgId: string) => {
      const pkg = getCoursePackageById(pkgId);
      if (pkg) {
        const status = getOfferingStatusForExams(launchControls.completeCourse, pkg.includedExams);
        if (status !== 'OPEN') {
          return {
            eligible: false,
            targetPackageId: pkgId,
            reasonCode: 'COMPLETE_COURSE_COMING_SOON',
            reason: status === 'COMING_SOON' ? 'Complete Course registration is opening soon.' : 'Complete Course upgrades are temporarily closed.',
          };
        }
      }
      return computeUpgradeQuote({ db, userId: decoded.uid, targetPackageId: pkgId });
    };

    if (targetPackageId) {
      const quote = await checkWithLaunchControl(targetPackageId);
      return NextResponse.json(quote);
    }

    // Return quotes for all 7 Complete Course targets so UI can show eligible upgrade offers cleanly
    const completePackages = COURSE_PACKAGES.filter((p) => p.courseType === 'complete');
    const quotes = await Promise.all(
      completePackages.map((p) => checkWithLaunchControl(p.id))
    );
    return NextResponse.json({ quotes });
  } catch (error: any) {
    console.error('Upgrade quote error:', error);
    return NextResponse.json({ error: 'Failed to compute upgrade quote.' }, { status: 500 });
  }
}
