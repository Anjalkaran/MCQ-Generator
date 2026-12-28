import type { Firestore } from 'firebase-admin/firestore';

export interface TopicAvailabilityBucket {
  mcqCount: number;
  notesCount: number;
  videoCount: number;
  pyqCount: number;
}

export interface SyllabusAvailabilitySummary {
  byTopicId: Record<string, TopicAvailabilityBucket>;
  byTopicName: Record<string, TopicAvailabilityBucket>;
  totalMcqDocs: number;
  computedAt: string;
  deduplicated: true;
}

interface MemoryCacheEntry {
  expiresAt: number;
  summary: SyllabusAvailabilitySummary;
}

const MEMORY_TTL_MS = 5 * 60 * 1000;
const FIRESTORE_TTL_MS = 15 * 60 * 1000;
let memoryCache: MemoryCacheEntry | null = null;

function stemNorm(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 120);
}

function ensureBucket(map: Record<string, TopicAvailabilityBucket>, key: string): TopicAvailabilityBucket {
  if (!map[key]) map[key] = { mcqCount: 0, notesCount: 0, videoCount: 0, pyqCount: 0 };
  return map[key];
}

/**
 * Pure deduplicated aggregator across syllabusMCQs, studyMaterials, lessons, and videoClasses.
 * Guarantees duplicate question stems inside or across multiple docs for the same topicId/topicName
 * are counted ONCE. Never exposes questions, answers, or liveTestBank.
 */
export function buildDeduplicatedAvailabilitySummary(params: {
  mcqDocs: Array<Record<string, any>>;
  notesDocs: Array<Record<string, any>>;
  videoDocs: Array<Record<string, any>>;
}): SyllabusAvailabilitySummary {
  const { mcqDocs, notesDocs, videoDocs } = params;
  const byTopicId: Record<string, TopicAvailabilityBucket> = {};
  const byTopicName: Record<string, TopicAvailabilityBucket> = {};

  const stemsById = new Map<string, Set<string>>();
  const pyqStemsById = new Map<string, Set<string>>();
  const stemsByName = new Map<string, Set<string>>();
  const pyqStemsByName = new Map<string, Set<string>>();

  for (const data of mcqDocs) {
    if (data.status && String(data.status).toUpperCase() === 'DRAFT') continue;
    if (data.published === false) continue;

    const tid = String(data.topicId || '').trim();
    const tname = String(data.topicName || data.topic || '').trim().toLowerCase();
    if (!tid && !tname) continue;

    let arr: any[] = [];
    if (data.content) {
      try {
        const parsed = JSON.parse(data.content);
        arr = Array.isArray(parsed) ? parsed : parsed?.mcqs || parsed?.questions || [];
      } catch {
        arr = [];
      }
    }

    if (!Array.isArray(arr)) continue;

    for (let idx = 0; idx < arr.length; idx++) {
      const q = arr[idx];
      if (
        !q ||
        String(q.status || '').toUpperCase() === 'QUARANTINED' ||
        String(q.academicStatus || '').toUpperCase() === 'EXCLUDED'
      ) {
        continue;
      }

      const norm = stemNorm(q.question || q.question_en || '') || `idx_${idx}`;
      if (tid) {
        if (!stemsById.has(tid)) stemsById.set(tid, new Set());
        stemsById.get(tid)!.add(norm);
        if (q.isPyq) {
          if (!pyqStemsById.has(tid)) pyqStemsById.set(tid, new Set());
          pyqStemsById.get(tid)!.add(norm);
        }
      }
      if (tname) {
        if (!stemsByName.has(tname)) stemsByName.set(tname, new Set());
        stemsByName.get(tname)!.add(norm);
        if (q.isPyq) {
          if (!pyqStemsByName.has(tname)) pyqStemsByName.set(tname, new Set());
          pyqStemsByName.get(tname)!.add(norm);
        }
      }
    }
  }

  for (const [tid, set] of stemsById.entries()) {
    const b = ensureBucket(byTopicId, tid);
    b.mcqCount = set.size;
    b.pyqCount = pyqStemsById.get(tid)?.size || 0;
  }
  for (const [tname, set] of stemsByName.entries()) {
    const b = ensureBucket(byTopicName, tname);
    b.mcqCount = set.size;
    b.pyqCount = pyqStemsByName.get(tname)?.size || 0;
  }

  for (const data of notesDocs) {
    if (data.status && String(data.status).toUpperCase() !== 'PUBLISHED') continue;
    const tid = String(data.topicId || '').trim();
    const tname = String(data.topicName || '').trim().toLowerCase();
    if (tid) ensureBucket(byTopicId, tid).notesCount += 1;
    if (tname) ensureBucket(byTopicName, tname).notesCount += 1;
  }

  for (const data of videoDocs) {
    if (data.status && String(data.status).toUpperCase() !== 'PUBLISHED') continue;
    const topicIdSet = new Set<string>();
    const topicNameSet = new Set<string>();

    const primaryTid = String(data.topicId || '').trim();
    if (primaryTid) topicIdSet.add(primaryTid);
    if (Array.isArray(data.topicIds)) {
      for (const t of data.topicIds) {
        const clean = String(t || '').trim();
        if (clean) topicIdSet.add(clean);
      }
    }

    const primaryTname = String(data.topicName || '').trim().toLowerCase();
    if (primaryTname) topicNameSet.add(primaryTname);
    if (Array.isArray(data.topicMappings)) {
      for (const m of data.topicMappings) {
        const cleanName = String(m?.topicName || '').trim().toLowerCase();
        if (cleanName) topicNameSet.add(cleanName);
      }
    }

    for (const tid of topicIdSet) ensureBucket(byTopicId, tid).videoCount += 1;
    for (const tname of topicNameSet) ensureBucket(byTopicName, tname).videoCount += 1;
  }

  return {
    byTopicId,
    byTopicName,
    totalMcqDocs: mcqDocs.length,
    computedAt: new Date().toISOString(),
    deduplicated: true,
  };
}

export async function invalidateSyllabusAvailabilityCache(db?: Firestore | null) {
  memoryCache = null;
  if (!db) return;
  try {
    await db.collection('syllabusAvailability').doc('summary').set(
      { invalidatedAt: new Date().toISOString(), valid: false },
      { merge: true }
    );
  } catch {
    // Non-blocking
  }
}

export async function getCachedSyllabusAvailability(
  db: Firestore,
  forceRefresh = false
): Promise<{ summary: SyllabusAvailabilitySummary; cacheSource: 'memory' | 'firestore_summary' | 'recomputed' }> {
  if (!forceRefresh && memoryCache && Date.now() < memoryCache.expiresAt) {
    return { summary: memoryCache.summary, cacheSource: 'memory' };
  }

  const summaryRef = db.collection('syllabusAvailability').doc('summary');
  if (!forceRefresh) {
    try {
      const snap = await summaryRef.get();
      if (snap.exists) {
        const d = snap.data() || {};
        const computedMs = d.computedAt ? new Date(d.computedAt).getTime() : 0;
        if (d.valid !== false && Date.now() - computedMs < FIRESTORE_TTL_MS && d.byTopicId) {
          const summary: SyllabusAvailabilitySummary = {
            byTopicId: d.byTopicId,
            byTopicName: d.byTopicName || {},
            totalMcqDocs: Number(d.totalMcqDocs || 0),
            computedAt: d.computedAt,
            deduplicated: true,
          };
          memoryCache = { expiresAt: Date.now() + MEMORY_TTL_MS, summary };
          return { summary, cacheSource: 'firestore_summary' };
        }
      }
    } catch {
      // Fall through to recompute
    }
  }

  const [sylSnap, matSnap, sylMatSnap, lessonSnap, vidSnap] = await Promise.all([
    db.collection('syllabusMCQs').get(),
    db.collection('studyMaterials').select('topicId', 'topicName', 'status').get().catch(() => null),
    db.collection('syllabusMaterials').select('topicId', 'topicName', 'status').get().catch(() => null),
    db.collection('lessons').select('topicId', 'topicName', 'status').get().catch(() => null),
    db.collection('videoClasses').select('topicId', 'topicName', 'status').get().catch(() => null),
  ]);

  const notesDocs: Array<Record<string, any>> = [];
  matSnap?.docs.forEach((d) => notesDocs.push(d.data()));
  sylMatSnap?.docs.forEach((d) => notesDocs.push(d.data()));

  const videoDocs: Array<Record<string, any>> = [];
  lessonSnap?.docs.forEach((d) => videoDocs.push(d.data()));
  vidSnap?.docs.forEach((d) => videoDocs.push(d.data()));

  const summary = buildDeduplicatedAvailabilitySummary({
    mcqDocs: sylSnap.docs.map((d) => d.data()),
    notesDocs,
    videoDocs,
  });

  memoryCache = { expiresAt: Date.now() + MEMORY_TTL_MS, summary };
  await summaryRef.set({ ...summary, valid: true }).catch(() => {});

  return { summary, cacheSource: 'recomputed' };
}
