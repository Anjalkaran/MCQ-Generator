import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import {
  buildReceiptDataFromPaymentDoc,
  generatePaymentReceiptPdfBytes,
} from '@/lib/subscriptions/receipt-pdf';

export const runtime = 'nodejs';

/**
 * Authenticated Downloadable Payment Receipt API.
 * - Enforces student ownership (or Admin RBAC).
 * - Rejects incomplete/unverified legacy records rather than fabricating receipts.
 * - Returns A4 PDF labeled "PAYMENT RECEIPT" (never GST Tax Invoice).
 */
export async function GET(req: NextRequest) {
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
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    let paymentId = String(searchParams.get('paymentId') || '').trim();
    const orderRefParam = String(searchParams.get('orderRef') || '').trim();
    const format = String(searchParams.get('format') || 'pdf').toLowerCase();

    const db = getFirebaseDb();
    let bookOrder: Record<string, any> | null = null;
    if (!paymentId && orderRefParam) {
      const ordSnap = await db.collection('bookOrders').doc(orderRefParam).get();
      if (ordSnap.exists) {
        bookOrder = ordSnap.data() || null;
        paymentId = String(bookOrder?.razorpayPaymentId || '');
      }
    }

    if (!paymentId) {
      return NextResponse.json({ error: 'paymentId or verified orderRef is required.' }, { status: 400 });
    }

    const paySnap = await db.collection('payments').doc(paymentId).get();
    if (!paySnap.exists) {
      return NextResponse.json({ error: 'Payment record not found.' }, { status: 404 });
    }

    const payData = paySnap.data() || {};
    if (!bookOrder && payData.orderType === 'BOOK_ORDER' && payData.orderRef) {
      const ordSnap = await db.collection('bookOrders').doc(String(payData.orderRef)).get();
      if (ordSnap.exists) bookOrder = ordSnap.data() || null;
    }

    const emailLower = String(decoded?.email || '').toLowerCase();
    const isStagingAdmin = process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
    const isAdmin =
      decoded?.admin === true ||
      isStagingAdmin ||
      Boolean(emailLower && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower));

    if (!isAdmin && String(payData.userId || '') !== decoded.uid) {
      return NextResponse.json(
        { code: 'UNAUTHORIZED_RECEIPT_ACCESS', error: 'You are not authorised to access this receipt.' },
        { status: 403 }
      );
    }

    const receiptData = buildReceiptDataFromPaymentDoc(paySnap.id, payData, bookOrder);
    if (!receiptData) {
      return NextResponse.json(
        {
          code: 'RECEIPT_UNAVAILABLE_INCOMPLETE',
          error: 'Receipt is unavailable because the payment record is incomplete or unverified.',
        },
        { status: 400 }
      );
    }

    if (format === 'json') {
      return NextResponse.json({ receipt: receiptData });
    }

    const pdfBytes = generatePaymentReceiptPdfBytes(receiptData);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Anjalkaran-Receipt-${receiptData.receiptRef}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('Payment receipt generation error:', error);
    return NextResponse.json({ error: 'Failed to generate payment receipt.' }, { status: 500 });
  }
}
