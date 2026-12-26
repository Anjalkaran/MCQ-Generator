import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import {
  INTEREST_BOOK_TYPES,
  VALID_BOOK_CHOICES,
  type BookInterestChoice,
  type BookInterestKey,
  type InterestExamCode,
} from '@/lib/bookstore/interest-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_CAMPAIGNS: Record<InterestExamCode, boolean> = {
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
      ? { ...DEFAULT_CAMPAIGNS, ...(snap.data() as Partial<Record<InterestExamCode, boolean>>) }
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

    if (body?.website || body?.company) {
      return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
    }

    const fullName = String(body?.fullName || '').trim();
    const mobile = normalizeIndianMobile(String(body?.mobile || ''));
    const consent = body?.consent === true;
    const rawExams = Array.isArray(body?.selectedExams) ? body.selectedExams : [];
    const rawResponses =
      body?.bookResponses && typeof body.bookResponses === 'object' ? body.bookResponses : {};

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
      ? { ...DEFAULT_CAMPAIGNS, ...(campSnap.data() as Partial<Record<InterestExamCode, boolean>>) }
      : DEFAULT_CAMPAIGNS;

    const validExams = new Set<InterestExamCode>(['MTS', 'POSTMAN', 'PA']);
    const selectedExams = Array.from(
      new Set(
        rawExams
          .map((e: any) => String(e).toUpperCase().trim() as InterestExamCode)
          .filter((e: InterestExamCode) => validExams.has(e) && campaigns[e] !== false)
      )
    );

    if (selectedExams.length === 0) {
      return NextResponse.json(
        { error: 'Please select at least one available examination.' },
        { status: 400 }
      );
    }

    // Require an explicit choice (English, Tamil, Hindi, or NOT_INTERESTED) for every book in selected exams
    const validatedResponses: Partial<Record<BookInterestKey, BookInterestChoice>> = {};
    for (const exam of selectedExams) {
      for (const bt of INTEREST_BOOK_TYPES) {
        const key = `${exam}_${bt.code}` as BookInterestKey;
        const val = String(rawResponses[key] || '').trim() as BookInterestChoice;
        if (!VALID_BOOK_CHOICES.has(val)) {
          return NextResponse.json(
            {
              error: `Please select a language or "Not Interested" for ${exam} — ${bt.label}.`,
            },
            { status: 400 }
          );
        }
        validatedResponses[key] = val;
      }
    }

    // Explicit protected QA flag: only Admin-authenticated QA requests with x-qa-synthetic: 1 can mark isSyntheticQa
    let isSyntheticQa = false;
    if (req.headers.get('x-qa-synthetic') === '1') {
      const authHeader = req.headers.get('authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (token) {
        try {
          const decoded = await getFirebaseAuth().verifyIdToken(token);
          const emailLower = String(decoded?.email || '').toLowerCase();
          if (decoded?.admin === true || (emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower))) {
            isSyntheticQa = true;
          }
        } catch {
          isSyntheticQa = false;
        }
      }
    }

    const nowIso = new Date().toISOString();
    const docRef = db.collection('bookInterestRequests').doc(mobile);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists) {
        const existing = snap.data() as Record<string, any>;
        const prevResponses =
          existing.bookResponses && typeof existing.bookResponses === 'object' ? existing.bookResponses : {};

        // Protect existing customer responses and fullName from unverified overwrites
        const conflictingKeys = Object.keys(validatedResponses).filter((k) => Boolean(prevResponses[k]));
        if (conflictingKeys.length > 0) {
          return { conflict: true as const, existingName: existing.fullName };
        }

        // Only allow appending previously unanswered examinations; never overwrite fullName or existing answers
        const mergedResponses: Partial<Record<BookInterestKey, BookInterestChoice>> = {
          ...validatedResponses,
          ...prevResponses,
        };
        const prevExams: InterestExamCode[] = Array.isArray(existing.selectedExams)
          ? existing.selectedExams
          : Array.isArray(existing.selectedBooks)
          ? existing.selectedBooks
          : [];
        const mergedExams = Array.from(new Set<InterestExamCode>([...prevExams, ...selectedExams]));
        const prevAdditions = Array.isArray(existing.unverifiedAdditions) ? existing.unverifiedAdditions : [];

        tx.update(docRef, {
          selectedExams: mergedExams,
          selectedBooks: mergedExams,
          bookResponses: mergedResponses,
          hasUnverifiedAddition: true,
          unverifiedAdditionAt: nowIso,
          unverifiedAdditions: [
            ...prevAdditions,
            { selectedExams, addedKeys: Object.keys(validatedResponses), at: nowIso },
          ],
          updatedAt: nowIso,
        });
        return {
          conflict: false as const,
          isExistingCustomer: true,
          selectedExams: mergedExams,
          bookResponses: mergedResponses,
        };
      }

      tx.set(docRef, {
        mobile,
        fullName,
        selectedExams,
        selectedBooks: selectedExams,
        bookResponses: validatedResponses,
        consent: true,
        contactStatus: 'PENDING',
        ...(isSyntheticQa ? { isSyntheticQa: true } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      return {
        conflict: false as const,
        isExistingCustomer: false,
        selectedExams,
        bookResponses: validatedResponses,
      };
    });

    if (result.conflict) {
      return NextResponse.json(
        {
          code: 'EXISTING_RESPONSE_PROTECTED',
          error:
            'This mobile number is already registered for one or more selected books. Existing responses cannot be overwritten without verification.',
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      isExistingCustomer: result.isExistingCustomer,
      selectedExams: result.selectedExams,
      bookResponses: result.bookResponses,
      message:
        'Thank you for registering your interest in Anjalkaran examination preparation books. We will notify you when your selected printed books are available for purchase. Registration is free and does not create a purchase obligation.',
    });
  } catch (error: any) {
    console.error('POST /api/book-request error:', error);
    return NextResponse.json({ error: 'Unable to submit registration right now.' }, { status: 500 });
  }
}
