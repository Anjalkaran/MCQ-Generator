import { jsPDF } from 'jspdf';
import { formatIstDate } from '@/lib/subscriptions/course-catalog';

export interface PaymentReceiptData {
  receiptRef: string;
  receiptDateIst: string;
  customerName: string;
  packageName: string;
  includedExams: string[];
  amountPaise: number;
  currency: string;
  status: string;
  paymentDateIst: string;
  paymentId: string;
  orderId: string;
  validityLabel: string;
  orderType?: 'COURSE_PURCHASE' | 'COURSE_UPGRADE' | 'BOOK_ORDER';
  orderRef?: string;
  bookItems?: Array<{ title: string; edition?: string; quantity: number; unitPricePaise: number }>;
  subtotalPaise?: number;
  discountPaise?: number;
  shippingPaise?: number;
  isUpgrade?: boolean;
  originalPackagePricePaise?: number;
  appliedUpgradeCreditPaise?: number;
  refundStatus?: string;
  refundAmountPaise?: number;
  refundId?: string;
}

function formatInrText(paise: number): string {
  const rupees = (Number(paise) || 0) / 100;
  return `INR ${rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildReceiptDataFromPaymentDoc(
  docId: string,
  p: Record<string, any>,
  bookOrder?: Record<string, any> | null
): PaymentReceiptData | null {
  if (!p || p.status !== 'verified') return null;
  const amountPaise = Number(p.amountInPaise ?? Math.round(Number(p.amountInr || 0) * 100));
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) return null;

  const rawDate = p.verifiedAt?.toDate ? p.verifiedAt.toDate() : p.verifiedAt || p.createdAt;
  const paymentDateIst = formatIstDate(rawDate) || formatIstDate(new Date());

  if (p.orderType === 'BOOK_ORDER' || bookOrder) {
    const items = Array.isArray(bookOrder?.items) ? bookOrder.items : [];
    return {
      receiptRef: `RCPT-${String(p.orderRef || bookOrder?.orderRef || docId).replace(/[^A-Za-z0-9]/g, '').slice(-12).toUpperCase()}`,
      receiptDateIst: formatIstDate(new Date()),
      customerName: String(bookOrder?.deliveryAddress?.name || p.userName || 'Bookstore Customer'),
      packageName: `Anjalkaran Bookstore Order ${p.orderRef || bookOrder?.orderRef || ''}`.trim(),
      includedExams: [],
      amountPaise,
      currency: String(p.currency || 'INR').toUpperCase(),
      status: String(p.status || 'verified').toUpperCase(),
      paymentDateIst,
      paymentId: String(p.paymentId || docId),
      orderId: String(p.orderId || bookOrder?.razorpayOrderId || 'N/A'),
      validityLabel: 'Physical Book Order',
      orderType: 'BOOK_ORDER',
      orderRef: String(p.orderRef || bookOrder?.orderRef || ''),
      bookItems: items.map((it: any) => ({
        title: String(it.title || 'Book'),
        edition: it.edition ? String(it.edition) : undefined,
        quantity: Number(it.quantity || 1),
        unitPricePaise: Number(it.unitPricePaise || 0),
      })),
      subtotalPaise: Number(bookOrder?.subtotalPaise ?? amountPaise),
      discountPaise: Number(bookOrder?.discountPaise ?? 0),
      shippingPaise: Number(bookOrder?.shippingPaise ?? 0),
      refundStatus: p.refundStatus && p.refundStatus !== 'none' ? String(p.refundStatus).toUpperCase() : undefined,
      refundAmountPaise: p.refundAmountInPaise ? Number(p.refundAmountInPaise) : undefined,
      refundId: p.refundId ? String(p.refundId) : undefined,
    };
  }
  const exams: string[] = Array.isArray(p.includedExams) && p.includedExams.length > 0
    ? p.includedExams
    : p.planId?.includes('pa')
    ? ['PA']
    : p.planId?.includes('postman')
    ? ['POSTMAN']
    : ['MTS'];

  let validityLabel = 'Valid as per active subscription terms';
  if (p.courseType === 'complete') {
    validityLabel = 'Valid until the applicable examination';
  } else if (p.courseType === 'test_batch') {
    validityLabel = p.proValidUntil ? `90 days (until ${formatIstDate(p.proValidUntil)})` : '90 days from activation';
  } else if (p.proValidUntil) {
    validityLabel = `Valid until ${formatIstDate(p.proValidUntil)}`;
  }

  return {
    receiptRef: `RCPT-${String(p.paymentId || docId).replace(/[^A-Za-z0-9]/g, '').slice(-10).toUpperCase()}`,
    receiptDateIst: formatIstDate(new Date()),
    customerName: String(p.userName || 'Academy Student'),
    packageName: String(p.planName || p.planId || 'Anjalkaran Academy Course'),
    includedExams: exams,
    amountPaise,
    currency: String(p.currency || 'INR').toUpperCase(),
    status: String(p.status || 'verified').toUpperCase(),
    paymentDateIst,
    paymentId: String(p.paymentId || docId),
    orderId: String(p.orderId || 'N/A'),
    validityLabel,
    isUpgrade: Boolean(p.isUpgrade),
    originalPackagePricePaise: p.originalPackagePricePaise ? Number(p.originalPackagePricePaise) : undefined,
    appliedUpgradeCreditPaise: p.appliedUpgradeCreditPaise ? Number(p.appliedUpgradeCreditPaise) : undefined,
    refundStatus: p.refundStatus && p.refundStatus !== 'none' ? String(p.refundStatus).toUpperCase() : undefined,
    refundAmountPaise: p.refundAmountInPaise ? Number(p.refundAmountInPaise) : undefined,
    refundId: p.refundId ? String(p.refundId) : undefined,
  };
}

/**
 * Generate a clean A4 PDF labeled "PAYMENT RECEIPT" using Anjalkaran Academy branding.
 * Does NOT label as GST Tax Invoice or invent GSTIN/tax numbers.
 */
export function generatePaymentReceiptPdfBytes(data: PaymentReceiptData): Uint8Array {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header band (#0F172A Dark Navy + #D62927 Primary Red accent)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(214, 41, 39);
  doc.rect(0, 34, 210, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ANJALKARAN ACADEMY', 16, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(232, 181, 41); // #E8B529 Golden Yellow
  doc.text('Postal Examination Learning Platform  |  https://anjalkaran.in', 16, 23);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('PAYMENT RECEIPT', 194, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Ref: ${data.receiptRef}`, 194, 25, { align: 'right' });

  // Summary Highlight Box (#F8FAFC)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(16, 46, 178, 30, 3, 3, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('AMOUNT PAID', 22, 54);
  doc.text('PAYMENT STATUS', 120, 54);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(20);
  doc.text(formatInrText(data.amountPaise), 22, 65);

  doc.setTextColor(21, 128, 61); // #15803D Success Green
  doc.setFontSize(12);
  doc.text(data.status, 120, 64);

  // Transaction Details Table
  let y = 88;
  const rows: Array<[string, string]> = data.orderType === 'BOOK_ORDER'
    ? [
        ['Receipt Reference', data.receiptRef],
        ['Book Order Ref', data.orderRef || 'N/A'],
        ['Receipt Date (IST)', data.receiptDateIst],
        ['Customer Name', data.customerName],
        ...((data.bookItems || []).map((it, idx) => [
          `Item ${idx + 1}`,
          `${it.title}${it.edition ? ` (${it.edition})` : ''} × ${it.quantity} @ ${formatInrText(it.unitPricePaise)}`,
        ]) as Array<[string, string]>),
        ['Subtotal', formatInrText(data.subtotalPaise || data.amountPaise)],
        ...(data.discountPaise ? ([['Discount', `- ${formatInrText(data.discountPaise)}`]] as Array<[string, string]>) : []),
        ['Shipping Charges', formatInrText(data.shippingPaise || 0)],
        ['Total Paid', formatInrText(data.amountPaise)],
        ['Payment Date (IST)', data.paymentDateIst],
        ['Razorpay Payment ID', data.paymentId],
        ['Razorpay Order ID', data.orderId],
      ]
    : [
        ['Receipt Reference', data.receiptRef],
        ['Receipt Date (IST)', data.receiptDateIst],
        ['Student Name', data.customerName],
        ['Course / Package', data.packageName],
        ['Included Examinations', data.includedExams.join(', ')],
        ['Validity', data.validityLabel],
        ['Payment Date (IST)', data.paymentDateIst],
        ['Razorpay Payment ID', data.paymentId],
        ['Razorpay Order ID', data.orderId],
        ['Currency', data.currency],
      ];

  if (data.isUpgrade && data.originalPackagePricePaise !== undefined) {
    rows.push(['Complete Course Price', formatInrText(data.originalPackagePricePaise)]);
    rows.push(['Applied Upgrade Credit', `- ${formatInrText(data.appliedUpgradeCreditPaise || 0)}`]);
    rows.push(['Net Upgrade Paid', formatInrText(data.amountPaise)]);
  }

  if (data.refundStatus) {
    rows.push(['Refund Status', data.refundStatus]);
    if (data.refundAmountPaise) {
      rows.push(['Refunded Amount', formatInrText(data.refundAmountPaise)]);
    }
    if (data.refundId) {
      rows.push(['Refund Reference', data.refundId]);
    }
  }

  doc.setFontSize(10);
  for (const [label, value] of rows) {
    doc.setDrawColor(241, 245, 249);
    doc.line(16, y + 3, 194, y + 3);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(label, 18, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(value, 108);
    doc.text(wrapped, 84, y);
    y += Math.max(8.5, wrapped.length * 5.2 + 3.5);
  }

  // Footer note (honest non-GST payment receipt disclosure)
  y = Math.max(y + 10, 255);
  doc.setDrawColor(226, 232, 240);
  doc.line(16, y, 194, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('This is a computer-generated Payment Receipt for your verified transaction on Anjalkaran Academy.', 16, y + 7);
  doc.text('One-time payment (no recurring charges). Support: support@anjalkaran.in | https://anjalkaran.in', 16, y + 12);

  const ab = doc.output('arraybuffer');
  return new Uint8Array(ab);
}
