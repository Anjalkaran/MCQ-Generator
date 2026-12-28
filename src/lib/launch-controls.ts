export type AvailabilityStatus = 'COMING_SOON' | 'OPEN' | 'CLOSED';
export type LaunchExamCode = 'MTS' | 'POSTMAN' | 'PA';

export interface LaunchControlsConfig {
  testBatch: Record<LaunchExamCode, AvailabilityStatus>;
  completeCourse: Record<LaunchExamCode, AvailabilityStatus>;
  printedBookInterest: Record<LaunchExamCode, AvailabilityStatus>;
  printedBookSales: Record<LaunchExamCode, AvailabilityStatus>;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_LAUNCH_CONTROLS: LaunchControlsConfig = {
  testBatch: {
    MTS: 'OPEN',
    POSTMAN: 'OPEN',
    PA: 'OPEN',
  },
  completeCourse: {
    MTS: 'COMING_SOON',
    POSTMAN: 'COMING_SOON',
    PA: 'COMING_SOON',
  },
  printedBookInterest: {
    MTS: 'OPEN',
    POSTMAN: 'OPEN',
    PA: 'OPEN',
  },
  printedBookSales: {
    MTS: 'COMING_SOON',
    POSTMAN: 'COMING_SOON',
    PA: 'COMING_SOON',
  },
};

export function getOfferingStatusForExams(
  map: Record<LaunchExamCode, AvailabilityStatus> | undefined,
  exams: string[]
): AvailabilityStatus {
  const normalized = exams
    .map((e) => String(e).toUpperCase())
    .filter((e): e is LaunchExamCode => e === 'MTS' || e === 'POSTMAN' || e === 'PA');

  if (normalized.length === 0) {
    const vals = Object.values(map || DEFAULT_LAUNCH_CONTROLS.testBatch);
    if (vals.includes('OPEN')) return 'OPEN';
    if (vals.includes('COMING_SOON')) return 'COMING_SOON';
    return 'CLOSED';
  }

  const statuses = normalized.map((ex) => (map && map[ex]) || 'COMING_SOON');
  if (statuses.every((s) => s === 'OPEN')) return 'OPEN';
  if (statuses.includes('CLOSED')) return 'CLOSED';
  return 'COMING_SOON';
}

export function formatAvailabilityLabel(status: AvailabilityStatus, isCourse = true): string {
  if (status === 'OPEN') return 'Registration Open';
  if (status === 'CLOSED') return 'Temporarily Closed';
  return isCourse ? 'Registration Opening Soon' : 'Coming Soon';
}
