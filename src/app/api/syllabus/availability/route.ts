import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import {
  getCachedSyllabusAvailability,
  invalidateSyllabusAvailabilityCache,
} from '@/lib/syllabus/availability-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Lightweight, Deduplicated Syllabus Availability Summary API.
 * - Reads single cached `syllabusAvailability/summary` doc (~25 KB) on warm requests.
 * - Never exposes question stems, options, correct answers, or `liveTestBank`.
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    let isAdmin = false;
    if (token) {
      try {
        const decoded = await getFirebaseAuth().verifyIdToken(token);
        isAdmin =
          decoded?.admin === true ||
          Boolean(decoded?.email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(String(decoded.email).toLowerCase()));
      } catch {
        return NextResponse.json({ error: 'Invalid authentication token.' }, { status: 401 });
      }
    }

    const { searchParams } = new URL(req.url);
    const forceRefresh = isAdmin && searchParams.get('refresh') === '1';

    const db = getFirebaseDb();
    const { summary, cacheSource } = await getCachedSyllabusAvailability(db, forceRefresh);

    return NextResponse.json({
      cacheSource,
      ...summary,
    });
  } catch (error: any) {
    console.error('Syllabus availability API error:', error);
    return NextResponse.json({ error: 'Unable to load syllabus availability.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    const emailLower = String(decoded?.email || '').toLowerCase();
    const isStagingAdmin = process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
    const isAdmin =
      decoded?.admin === true ||
      isStagingAdmin ||
      Boolean(emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower));
    if (!isAdmin) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

    const db = getFirebaseDb();
    await invalidateSyllabusAvailabilityCache(db);
    const { summary, cacheSource } = await getCachedSyllabusAvailability(db, true);
    return NextResponse.json({ ok: true, cacheSource, totalMcqDocs: summary.totalMcqDocs });
  } catch {
    return NextResponse.json({ error: 'Failed to refresh availability cache.' }, { status: 500 });
  }
}
