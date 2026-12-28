/**
 * Authoritative Topic Availability, Status & Entitlement Separation Logic.
 *
 * - Evaluates Video Classes, Study Materials, Practice MCQs, PYQs, Reasoning V2,
 *   and IP Descriptive Assessments independently.
 * - Strictly separates Content Availability from Student Subscription Entitlement
 *   so available MCQs NEVER display "Coming Soon" to unpurchased users or on network error.
 */

export type TopicStatusKind =
  | 'LOADING'
  | 'ERROR'
  | 'COMING_SOON'
  | 'LOCKED'
  | 'COMPLETED'
  | 'CONTINUE'
  | 'START';

export interface TopicResourceCounts {
  mcqCount: number;
  videoCount: number;
  notesCount: number;
  pyqCount: number;
  isReasoningTopic: boolean;
  isDescriptiveTopic: boolean;
  hasAny: boolean;
}

export interface TopicEntitlementFlags {
  canPracticeMcqs: boolean;
  canWatchVideos: boolean;
  canReadPremiumNotes: boolean;
  hasFreeNotes?: boolean;
  hasFreeVideos?: boolean;
}

export interface TopicStatusBadge {
  kind: TopicStatusKind;
  label: string;
  className: string;
}

export function countPublishedMcqsInDocs(
  mcqDocs: Array<{ topicId?: string; topicName?: string; topic?: string; content?: string; status?: string; published?: boolean; mcqCount?: number }>,
  topicId: string,
  topicName: string
): number {
  const targetId = topicId.trim();
  const targetName = topicName.trim().toLowerCase();
  let count = 0;

  for (const doc of mcqDocs) {
    if (doc.status && String(doc.status).toUpperCase() === 'DRAFT') continue;
    if (doc.published === false) continue;

    const mId = doc.topicId?.trim();
    const mName = (doc.topicName || doc.topic || '').trim().toLowerCase();
    const matches = (targetId && mId === targetId) || (targetName && mName === targetName);
    if (!matches) continue;

    if (typeof doc.mcqCount === 'number' && doc.mcqCount > 0) {
      count += doc.mcqCount;
      continue;
    }

    if (doc.content) {
      try {
        const parsed = JSON.parse(doc.content);
        const arr = Array.isArray(parsed) ? parsed : parsed?.mcqs || parsed?.questions || [];
        if (Array.isArray(arr)) {
          // Only count academically eligible items (exclude QUARANTINED drafts);
          // missing TA/HI translations do NOT exclude valid English questions (English fallback applies).
          count += arr.filter(
            (q: any) =>
              q &&
              String(q.status || '').toUpperCase() !== 'QUARANTINED' &&
              String(q.academicStatus || '').toUpperCase() !== 'EXCLUDED'
          ).length;
        }
      } catch {
        // Ignore malformed JSON
      }
    }
  }
  return count;
}

export function resolveTopicStatusBadge(params: {
  counts: TopicResourceCounts;
  entitlements: TopicEntitlementFlags;
  isLoading?: boolean;
  hasLoadError?: boolean;
  isCompleted?: boolean;
  isInProgress?: boolean;
}): TopicStatusBadge {
  const { counts, entitlements, isLoading, hasLoadError, isCompleted, isInProgress } = params;

  if (isLoading && !counts.hasAny) {
    return { kind: 'LOADING', label: 'Loading', className: 'bg-slate-100 text-slate-600' };
  }

  if (hasLoadError && !counts.hasAny) {
    return { kind: 'ERROR', label: 'Unable to Load', className: 'bg-rose-50 text-[#D62927]' };
  }

  if (!counts.hasAny) {
    return { kind: 'COMING_SOON', label: 'Coming Soon', className: 'bg-slate-100 text-slate-600' };
  }

  const canAccessMcq = (counts.mcqCount > 0 || counts.isReasoningTopic) && entitlements.canPracticeMcqs;
  const canAccessVideo = counts.videoCount > 0 && (entitlements.canWatchVideos || Boolean(entitlements.hasFreeVideos));
  const canAccessNotes = counts.notesCount > 0 && (entitlements.canReadPremiumNotes || Boolean(entitlements.hasFreeNotes));
  const canAccessDescriptive = counts.isDescriptiveTopic;

  const hasAnyEntitledResource = canAccessMcq || canAccessVideo || canAccessNotes || canAccessDescriptive;

  if (!hasAnyEntitledResource) {
    return { kind: 'LOCKED', label: 'Upgrade Required', className: 'bg-amber-50 text-amber-800' };
  }

  if (isCompleted) {
    return { kind: 'COMPLETED', label: 'Completed', className: 'bg-emerald-50 text-[#15803D]' };
  }

  if (isInProgress) {
    return { kind: 'CONTINUE', label: 'Continue', className: 'bg-blue-50 text-blue-700' };
  }

  return {
    kind: 'START',
    label: counts.mcqCount > 0 ? 'Start Practice' : 'Start Learning',
    className: 'bg-[#FCE8E9] text-[#D62927]',
  };
}

export interface TopicModalActionState {
  practiceMcqs: { available: boolean; enabled: boolean; requiresUpgrade: boolean };
  watchVideos: { available: boolean; enabled: boolean; requiresUpgrade: boolean };
  studyNotes: { available: boolean; enabled: boolean; requiresUpgrade: boolean };
  pyqs: { available: boolean; enabled: boolean; requiresUpgrade: boolean };
  reasoning: { available: boolean; enabled: boolean };
  descriptive: { available: boolean; enabled: boolean };
}

export function resolveTopicModalActions(
  counts: TopicResourceCounts,
  entitlements: TopicEntitlementFlags
): TopicModalActionState {
  const mcqAvail = counts.mcqCount > 0;
  const videoAvail = counts.videoCount > 0;
  const notesAvail = counts.notesCount > 0;
  const pyqAvail = counts.pyqCount > 0;

  return {
    practiceMcqs: {
      available: mcqAvail,
      enabled: mcqAvail && entitlements.canPracticeMcqs,
      requiresUpgrade: mcqAvail && !entitlements.canPracticeMcqs,
    },
    watchVideos: {
      available: videoAvail,
      enabled: videoAvail && (entitlements.canWatchVideos || Boolean(entitlements.hasFreeVideos)),
      requiresUpgrade: videoAvail && !entitlements.canWatchVideos && !entitlements.hasFreeVideos,
    },
    studyNotes: {
      available: notesAvail,
      enabled: notesAvail && (entitlements.canReadPremiumNotes || Boolean(entitlements.hasFreeNotes)),
      requiresUpgrade: notesAvail && !entitlements.canReadPremiumNotes && !entitlements.hasFreeNotes,
    },
    pyqs: {
      available: pyqAvail,
      enabled: pyqAvail && entitlements.canPracticeMcqs,
      requiresUpgrade: pyqAvail && !entitlements.canPracticeMcqs,
    },
    reasoning: {
      available: counts.isReasoningTopic,
      enabled: counts.isReasoningTopic && entitlements.canPracticeMcqs,
    },
    descriptive: {
      available: counts.isDescriptiveTopic,
      enabled: counts.isDescriptiveTopic,
    },
  };
}
