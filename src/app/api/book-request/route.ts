import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export type InterestBookCode = 'MTS' | 'POSTMAN' | 'PA';

const DEFAULT_CAMPAIGNS: Record<InterestBookCode, boolean> = {
  MTS: true,
  POSTMAN: true,
  PA: true,
};

// In-memory sliding-window rate limiter (max 10 submissions / 5 minutes per IP)
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;
const ipBuckets = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (ipBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) return false;
  prev.push(now);
  ipBuckets.set(ip, prev);
  return true;
}

export function normalizeIndianMobile(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export async function GET() {
  try {
    const db = getFirebaseDb();
    const snap = await db.collection('bookstoreConfig').doc('interestCampaigns').get();
    const campaigns = snap.exists
      ? { ...DEFAULT_CAMPAIGNS, ...(snap.data() as Partial<Record<InterestBookCode, boolean>>) }
      : DEFAULT_CAMPAIGNS;
    return NextResponse.json({ campaigns });
  } catch (error: any) {
    console.error('GET /api/book-request error:', error);
    return NextResponse.json({ campaigns: DEFAULT_CAMPAIGNS });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many registration requests. Please wait a few minutes and try again.' },
        { status: 429 }
      );
    }

    const body = await req.json();

    // Basic spam honeypot guard
    if (body?.website || body?.company) {
      return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
    }

    const fullName = String(body?.fullName || '').trim();
    const mobile = normalizeIndianMobile(String(body?.mobile || ''));
    const consent = body?.consent === true;
    const rawBooks = Array.isArray(body?.selectedBooks) ? body.selectedBooks : [];

    if (fullName.length < 2 || fullName.length > 100) {
      return NextResponse.json({ error: 'Please enter your full name (at least 2 characters).' }, { status: 400 });
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit Indian mobile / WhatsApp number.' },
        { status: 400 }
      );
    }
    if (!consent) {
      return NextResponse.json(
        { error: 'Please confirm your consent to receive book availability updates.' },
        { status: 400 }
      );
    }

    const db = getFirebaseDb();
    const campSnap = await db.collection('bookstoreConfig').doc('interestCampaigns').get();
    const campaigns = campSnap.exists
      ? { ...DEFAULT_CAMPAIGNS, ...(campSnap.data() as Partial<Record<InterestBookCode, boolean>>) }
      : DEFAULT_CAMPAIGNS;

    const validCodes = new Set<InterestBookCode>(['MTS', 'POSTMAN', 'PA']);
    const requestedBooks = Array.from(
      new Set(
        rawBooks
          .map((b: any) => String(b).toUpperCase().trim() as InterestBookCode)
          .filter((b: InterestBookCode) => validCodes.has(b) && campaigns[b] !== false)
      )
    );

    if (requestedBooks.length === 0) {
      return NextResponse.json(
        { error: 'Please select at least one available examination book.' },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const docRef = db.collection('bookInterestRequests').doc(mobile);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists) {
        const existing = snap.data() as Record<string, any>;
        const prevBooks: InterestBookCode[] = Array.isArray(existing.selectedBooks) ? existing.selectedBooks : [];
        const mergedBooks = Array.from(new Set<InterestBookCode>([...prevBooks, ...requestedBooks]));
        tx.update(docRef, {
          fullName,
          selectedBooks: mergedBooks,
          consent: true,
          updatedAt: nowIso,
        });
        return { isExistingCustomer: true, selectedBooks: mergedBooks };
      }

      tx.set(docRef, {
        mobile,
        fullName,
        selectedBooks: requestedBooks,
        consent: true,
        contactStatus: 'PENDING',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      return { isExistingCustomer: false, selectedBooks: requestedBooks };
    });

    return NextResponse.json({
      success: true,
      isExistingCustomer: result.isExistingCustomer,
      selectedBooks: result.selectedBooks,
      message:
        'Thank you for registering your interest in Anjalkaran examination preparation books. We will notify you when your selected printed books are available for purchase. Registration is free and does not create a purchase obligation.',
    });
  } catch (error: any) {
    console.error('POST /api/book-request error:', error);
    return NextResponse.json({ error: 'Unable to submit registration right now.' }, { status: 500 });
  }
}
