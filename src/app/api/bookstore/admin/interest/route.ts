import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { NINE_PLANNED_BOOKS } from '@/lib/bookstore/interest-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_CAMPAIGNS = { MTS: true, POSTMAN: true, PA: true };

function isAdminToken(decoded: any): boolean {
  const emailLower = String(decoded?.email || '').toLowerCase();
  return Boolean(
    decoded?.admin === true ||
      (emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower))
  );
}

async function requireAdmin(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false as const, status: 401, error: 'Administrator authentication required.' };
  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token);
    if (!isAdminToken(decoded)) {
      return { ok: false as const, status: 403, error: 'Forbidden: Administrator permissions required.' };
    }
    return { ok: true as const, decoded };
  } catch {
    return { ok: false as const, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

function getIstDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const db = getFirebaseDb();
    const { searchParams } = new URL(req.url);
    const format = searchParams.get('format');

    const [reqSnap, campSnap] = await Promise.all([
      db.collection('bookInterestRequests').get(),
      db.collection('bookstoreConfig').doc('interestCampaigns').get(),
    ]);

    const includeSynthetic = searchParams.get('includeSynthetic') === '1';
    const requests = reqSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .filter((r: any) => includeSynthetic || r.isSyntheticQa !== true)
      .sort((a: any, b: any) =>
        String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
      );

    // Compute 9-book demand matrix excluding explicit NOT_INTERESTED & unanswered responses from Total Interested
    const demandMatrix = NINE_PLANNED_BOOKS.map((book) => {
      let english = 0;
      let tamil = 0;
      let hindi = 0;
      let notInterested = 0;

      for (const r of requests as any[]) {
        const resp = r.bookResponses && typeof r.bookResponses === 'object' ? r.bookResponses[book.key] : undefined;
        if (resp === 'English') english += 1;
        else if (resp === 'Tamil') tamil += 1;
        else if (resp === 'Hindi') hindi += 1;
        else if (resp === 'NOT_INTERESTED') notInterested += 1;
      }

      return {
        key: book.key,
        exam: book.exam,
        examLabel: book.examLabel,
        bookType: book.bookType,
        bookLabel: book.bookLabel,
        english,
        tamil,
        hindi,
        notInterested,
        totalInterested: english + tamil + hindi,
      };
    });

    if (format === 'demand_csv') {
      const header = 'Examination,Book Type,English,Tamil,Hindi,Not Interested,Total Interested';
      const rows = demandMatrix.map((d) =>
        [
          `"${d.examLabel}"`,
          `"${d.bookLabel}"`,
          d.english,
          d.tamil,
          d.hindi,
          d.notInterested,
          d.totalInterested,
        ].join(',')
      );
      return new NextResponse([header, ...rows].join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="anjalkaran-book-demand-summary.csv"',
        },
      });
    }

    if (format === 'csv') {
      const bookHeaders = NINE_PLANNED_BOOKS.map((b) => `"${b.exam} - ${b.bookLabel}"`).join(',');
      const header = `Mobile,FullName,SelectedExams,${bookHeaders},ContactStatus,RegisteredAt,UpdatedAt`;
      const rows = requests.map((r: any) => {
        const exams = Array.isArray(r.selectedExams)
          ? r.selectedExams
          : Array.isArray(r.selectedBooks)
          ? r.selectedBooks
          : [];
        const respCols = NINE_PLANNED_BOOKS.map((b) => {
          const val = r.bookResponses?.[b.key];
          return `"${val || 'Unanswered'}"`;
        }).join(',');
        return [
          r.mobile || r.id,
          `"${String(r.fullName || '').replace(/"/g, '""')}"`,
          `"${exams.join('; ')}"`,
          respCols,
          r.contactStatus || 'PENDING',
          r.createdAt || '',
          r.updatedAt || '',
        ].join(',');
      });
      return new NextResponse([header, ...rows].join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="anjalkaran-book-interest-requests.csv"',
        },
      });
    }

    const todayIst = getIstDateKey(new Date().toISOString());
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

    let dailyCount = 0;
    let weeklyCount = 0;
    for (const r of requests as any[]) {
      const createdIso = String(r.createdAt || '');
      if (createdIso && getIstDateKey(createdIso) === todayIst) dailyCount += 1;
      if (createdIso && new Date(createdIso).getTime() >= sevenDaysAgoMs) weeklyCount += 1;
    }

    const mtsCount = demandMatrix.filter((d) => d.exam === 'MTS').reduce((s, d) => s + d.totalInterested, 0);
    const postmanCount = demandMatrix.filter((d) => d.exam === 'POSTMAN').reduce((s, d) => s + d.totalInterested, 0);
    const paCount = demandMatrix.filter((d) => d.exam === 'PA').reduce((s, d) => s + d.totalInterested, 0);

    const campaigns = campSnap.exists
      ? { ...DEFAULT_CAMPAIGNS, ...(campSnap.data() as any) }
      : DEFAULT_CAMPAIGNS;

    return NextResponse.json({
      metrics: {
        totalUniqueCustomers: requests.length,
        mtsCount,
        postmanCount,
        paCount,
        totalBookRequests: mtsCount + postmanCount + paCount,
        dailyCount,
        weeklyCount,
      },
      demandMatrix,
      campaigns,
      requests,
    });
  } catch (error: any) {
    console.error('GET /api/bookstore/admin/interest error:', error);
    return NextResponse.json({ error: 'Unable to load book interest requests.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const body = await req.json();
    const db = getFirebaseDb();

    if (body?.campaigns) {
      const payload = {
        MTS: body.campaigns.MTS !== false,
        POSTMAN: body.campaigns.POSTMAN !== false,
        PA: body.campaigns.PA !== false,
        updatedAt: new Date().toISOString(),
      };
      await db.collection('bookstoreConfig').doc('interestCampaigns').set(payload, { merge: true });
      return NextResponse.json({ campaigns: payload });
    }

    if (body?.mobile && body?.contactStatus) {
      await db.collection('bookInterestRequests').doc(String(body.mobile)).set(
        {
          contactStatus: String(body.contactStatus),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return NextResponse.json({ updated: true });
    }

    return NextResponse.json({ error: 'Invalid update payload.' }, { status: 400 });
  } catch (error: any) {
    console.error('PATCH /api/bookstore/admin/interest error:', error);
    return NextResponse.json({ error: 'Unable to update book interest data.' }, { status: 500 });
  }
}
