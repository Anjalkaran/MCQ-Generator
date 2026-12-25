import { NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CachedSummary {
  expiresAt: number;
  byTopicId: Record<string, { mcqCount: number; notesCount: number; videoCount: number; pyqCount: number }>;
  byTopicName: Record<string, { mcqCount: number; notesCount: number; videoCount: number; pyqCount: number }>;
  totalMcqDocs: number;
}

let cached: CachedSummary | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

function ensureBucket(
  map: Record<string, { mcqCount: number; notesCount: number; videoCount: number; pyqCount: number }>,
  key: string
) {
  if (!map[key]) map[key] = { mcqCount: 0, notesCount: 0, videoCount: 0, pyqCount: 0 };
  return map[key];
}

/**
 * Lightweight Syllabus Availability Summary API (~10 KB payload vs ~20 MB full MCQ dump).
 * Prevents client-side Firestore timeouts from turning populated topics into "Coming Soon".
 */
export async function GET() {
  try {
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json({
        cached: true,
        byTopicId: cached.byTopicId,
        byTopicName: cached.byTopicName,
        totalMcqDocs: cached.totalMcqDocs,
      });
    }

    const db = getFirebaseDb();
    const [sylSnap, matSnap, sylMatSnap, lessonSnap, vidSnap] = await Promise.all([
      db.collection('syllabusMCQs').get(),
      db.collection('studyMaterials').select('topicId', 'topicName', 'status').get().catch(() => null),
      db.collection('syllabusMaterials').select('topicId', 'topicName', 'status').get().catch(() => null),
      db.collection('lessons').select('topicId', 'topicName', 'status').get().catch(() => null),
      db.collection('videoClasses').select('topicId', 'topicName', 'status').get().catch(() => null),
    ]);

    const byTopicId: CachedSummary['byTopicId'] = {};
    const byTopicName: CachedSummary['byTopicName'] = {};

    for (const d of sylSnap.docs) {
      const data = d.data() || {};
      if (data.status && String(data.status).toUpperCase() === 'DRAFT') continue;
      if (data.published === false) continue;

      let mcqsInDoc = 0;
      let pyqsInDoc = 0;
      if (data.content) {
        try {
          const parsed = JSON.parse(data.content);
          const arr = Array.isArray(parsed) ? parsed : parsed?.mcqs || parsed?.questions || [];
          if (Array.isArray(arr)) {
            for (const q of arr) {
              if (
                q &&
                String(q.status || '').toUpperCase() !== 'QUARANTINED' &&
                String(q.academicStatus || '').toUpperCase() !== 'EXCLUDED'
              ) {
                mcqsInDoc++;
                if (q.isPyq) pyqsInDoc++;
              }
            }
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      const tid = String(data.topicId || '').trim();
      const tname = String(data.topicName || data.topic || '').trim().toLowerCase();
      if (tid) {
        const b = ensureBucket(byTopicId, tid);
        b.mcqCount += mcqsInDoc;
        b.pyqCount += pyqsInDoc;
      }
      if (tname) {
        const b = ensureBucket(byTopicName, tname);
        b.mcqCount += mcqsInDoc;
        b.pyqCount += pyqsInDoc;
      }
    }

    const addCounts = (snap: FirebaseFirestore.QuerySnapshot | null, field: 'notesCount' | 'videoCount') => {
      if (!snap) return;
      for (const d of snap.docs) {
        const data = d.data() || {};
        if (data.status && String(data.status).toUpperCase() !== 'PUBLISHED') continue;
        const tid = String(data.topicId || '').trim();
        const tname = String(data.topicName || '').trim().toLowerCase();
        if (tid) ensureBucket(byTopicId, tid)[field] += 1;
        if (tname) ensureBucket(byTopicName, tname)[field] += 1;
      }
    };

    addCounts(matSnap, 'notesCount');
    addCounts(sylMatSnap, 'notesCount');
    addCounts(lessonSnap, 'videoCount');
    addCounts(vidSnap, 'videoCount');

    cached = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      byTopicId,
      byTopicName,
      totalMcqDocs: sylSnap.size,
    };

    return NextResponse.json({
      cached: false,
      byTopicId,
      byTopicName,
      totalMcqDocs: sylSnap.size,
    });
  } catch (error: any) {
    console.error('Syllabus availability API error:', error);
    return NextResponse.json({ error: 'Unable to load syllabus availability.' }, { status: 500 });
  }
}
