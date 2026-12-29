// Pure security & validation helpers for /api/video/progress

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_WRITES = 30;
const progressWriteBuckets = new Map<string, number[]>();

export function checkProgressWriteRateLimit(key: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
  const prev = (progressWriteBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_WRITES) {
    const oldest = prev[0] || now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  prev.push(now);
  progressWriteBuckets.set(key, prev);
  return { allowed: true, retryAfterSec: 0 };
}

export function resolveLessonDurationSeconds(lessonData: Record<string, any> | null, language: string): number {
  const variants = lessonData?.variants;
  if (variants && typeof variants === 'object') {
    const v = variants[language] || Object.values(variants)[0];
    const dur = Number((v as any)?.durationSeconds || 0);
    if (Number.isFinite(dur) && dur > 0) return Math.min(14_400, dur);
  }
  const topDur = Number(lessonData?.durationSeconds || 0);
  return Number.isFinite(topDur) && topDur > 0 ? Math.min(14_400, topDur) : 3600;
}

export function mergeProgressState(
  existing: Record<string, any> | null,
  incoming: { seconds: number; completed: boolean; progressPct: number; clientUpdatedAtMs?: number; nowMs: number }
): { seconds: number; completed: boolean; progressPct: number; updatedAtMs: number; staleIgnored: boolean } {
  const prevCompleted = Boolean(existing?.completed);
  const prevUpdatedAtMs = Number(existing?.updatedAtMs || 0);
  const prevSeconds = Number(existing?.seconds || 0);

  if (
    existing &&
    typeof incoming.clientUpdatedAtMs === 'number' &&
    incoming.clientUpdatedAtMs > 0 &&
    incoming.clientUpdatedAtMs < prevUpdatedAtMs &&
    !incoming.completed
  ) {
    return {
      seconds: prevSeconds,
      completed: prevCompleted,
      progressPct: prevCompleted ? 100 : Number(existing.progressPct || 0),
      updatedAtMs: prevUpdatedAtMs,
      staleIgnored: true,
    };
  }

  const completed = prevCompleted || incoming.completed;
  const progressPct = completed ? 100 : incoming.progressPct;
  const seconds = Math.max(0, incoming.seconds);

  return {
    seconds,
    completed,
    progressPct,
    updatedAtMs: incoming.nowMs,
    staleIgnored: false,
  };
}
