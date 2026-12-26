import type { Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_LAUNCH_CONTROLS,
  type LaunchControlsConfig,
  type LaunchExamCode,
  type AvailabilityStatus,
} from '@/lib/launch-controls';

function normalizeExamMap(
  raw: any,
  fallback: Record<LaunchExamCode, AvailabilityStatus>
): Record<LaunchExamCode, AvailabilityStatus> {
  const valid = new Set<AvailabilityStatus>(['COMING_SOON', 'OPEN', 'CLOSED']);
  return {
    MTS: valid.has(raw?.MTS) ? raw.MTS : fallback.MTS,
    POSTMAN: valid.has(raw?.POSTMAN) ? raw.POSTMAN : fallback.POSTMAN,
    PA: valid.has(raw?.PA) ? raw.PA : fallback.PA,
  };
}

export async function loadLaunchControlsAdmin(db: Firestore): Promise<LaunchControlsConfig> {
  try {
    const snap = await db.collection('platformConfig').doc('launchControls').get();
    if (!snap.exists) return DEFAULT_LAUNCH_CONTROLS;
    const d = snap.data() || {};
    return {
      testBatch: normalizeExamMap(d.testBatch, DEFAULT_LAUNCH_CONTROLS.testBatch),
      completeCourse: normalizeExamMap(d.completeCourse, DEFAULT_LAUNCH_CONTROLS.completeCourse),
      printedBookInterest: normalizeExamMap(d.printedBookInterest, DEFAULT_LAUNCH_CONTROLS.printedBookInterest),
      printedBookSales: normalizeExamMap(d.printedBookSales, DEFAULT_LAUNCH_CONTROLS.printedBookSales),
      updatedAt: d.updatedAt,
      updatedBy: d.updatedBy,
    };
  } catch {
    return DEFAULT_LAUNCH_CONTROLS;
  }
}
