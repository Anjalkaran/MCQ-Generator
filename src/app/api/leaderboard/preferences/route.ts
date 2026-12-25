import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';

/**
 * Authenticated Student Leaderboard Privacy Preferences API.
 * Allows opting out of public rankings or setting a privacy-safe public display alias.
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
      return NextResponse.json({ error: 'Invalid authentication token.' }, { status: 401 });
    }

    const body = await req.json();
    const rankingOptOut = Boolean(body?.rankingOptOut);
    const rawAlias = String(body?.publicDisplayName || '').trim().slice(0, 32);

    if (rawAlias && (/@/.test(rawAlias) || /\d{8,}/.test(rawAlias))) {
      return NextResponse.json(
        { code: 'PII_NOT_ALLOWED_IN_ALIAS', error: 'Public display name cannot contain email addresses or phone numbers.' },
        { status: 400 }
      );
    }

    const db = getFirebaseDb();
    await db.collection('users').doc(decoded.uid).set(
      {
        rankingOptOut,
        publicDisplayName: rawAlias,
        rankingPrefUpdatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return NextResponse.json({ ok: true, rankingOptOut, publicDisplayName: rawAlias });
  } catch (error: any) {
    console.error('Leaderboard preferences error:', error);
    return NextResponse.json({ error: 'Failed to update privacy preferences.' }, { status: 500 });
  }
}
