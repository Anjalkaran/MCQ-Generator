import type { Firestore } from 'firebase-admin/firestore';

export type NotificationEventType =
  | 'STUDENT_REGISTRATION'
  | 'PAYMENT_CONFIRMATION'
  | 'TEST_BATCH_ENROLMENT'
  | 'COMPLETE_COURSE_ENROLMENT'
  | 'BOOK_ORDER_CONFIRMATION'
  | 'SHIPMENT_BOOKING'
  | 'TRACKING_UPDATE'
  | 'DELIVERY_CONFIRMATION'
  | 'FAILED_DELIVERY'
  | 'CANCELLATION'
  | 'REFUND_CONFIRMATION';

export type NotificationChannel = 'WHATSAPP' | 'EMAIL';
export type NotificationLang = 'en' | 'ta' | 'hi';

export interface NotificationDispatchRequest {
  eventType: NotificationEventType;
  channel: NotificationChannel;
  recipient: string;
  language?: NotificationLang;
  idempotencyKey: string;
  consentGranted: boolean;
  variables?: Record<string, string | number>;
  mode?: 'mock' | 'sandbox';
}

const TEMPLATES: Record<NotificationEventType, { version: string; subject: string; en: string; ta: string; hi: string }> = {
  STUDENT_REGISTRATION: {
    version: 'v1',
    subject: 'Welcome to Anjalkaran Academy',
    en: 'Welcome {{name}}! Your Anjalkaran Academy account is ready.',
    ta: 'வரவேற்கிறோம் {{name}}! உங்கள் அஞ்சல்காரன் அகாடமி கணக்கு தயாராக உள்ளது.',
    hi: 'स्वागत है {{name}}! आपका अंजलकरन अकादमी खाता तैयार है।',
  },
  PAYMENT_CONFIRMATION: {
    version: 'v1',
    subject: 'Payment Confirmed — Anjalkaran Academy',
    en: 'Payment of Rs.{{amount}} confirmed (Ref: {{ref}}).',
    ta: 'ரூ.{{amount}} கட்டணம் உறுதி செய்யப்பட்டது (Ref: {{ref}}).',
    hi: 'रु.{{amount}} का भुगतान सफल रहा (Ref: {{ref}})।',
  },
  TEST_BATCH_ENROLMENT: {
    version: 'v1',
    subject: 'Test Batch Activated',
    en: 'Your {{exam}} Test Batch is active for 90 days.',
    ta: 'உங்கள் {{exam}} தேர்வுத் தொகுப்பு 90 நாட்களுக்கு செயல்படுத்தப்பட்டது.',
    hi: 'आपका {{exam}} टेस्ट बैच 90 दिनों के लिए सक्रिय है।',
  },
  COMPLETE_COURSE_ENROLMENT: {
    version: 'v1',
    subject: 'Complete Course Activated',
    en: 'Your {{exam}} Complete Course is active.',
    ta: 'உங்கள் {{exam}} முழுப் பாடநெறி செயல்படுத்தப்பட்டது.',
    hi: 'आपका {{exam}} कम्प्लीट कोर्स सक्रिय हो गया है।',
  },
  BOOK_ORDER_CONFIRMATION: {
    version: 'v1',
    subject: 'Book Order Confirmed',
    en: 'Your Anjalkaran Bookstore order {{orderRef}} is confirmed.',
    ta: 'உங்கள் அஞ்சல்காரன் புத்தக ஆர்டர் {{orderRef}} உறுதி செய்யப்பட்டது.',
    hi: 'आपका अंजलकरन बुकस्टोर ऑर्डर {{orderRef}} कन्फर्म हो गया है।',
  },
  SHIPMENT_BOOKING: {
    version: 'v1',
    subject: 'Book Order Shipped via India Post',
    en: 'Order {{orderRef}} booked via India Post (Article: {{articleNumber}}).',
    ta: 'ஆர்டர் {{orderRef}} இந்தியா போஸ்ட் மூலம் அனுப்பப்பட்டது (Article: {{articleNumber}}).',
    hi: 'ऑर्डर {{orderRef}} इंडिया पोस्ट से बुक हो गया है (Article: {{articleNumber}})।',
  },
  TRACKING_UPDATE: {
    version: 'v1',
    subject: 'Shipment Tracking Update',
    en: 'Tracking update for {{articleNumber}}: {{status}}.',
    ta: '{{articleNumber}} கண்காணிப்பு தகவல்: {{status}}.',
    hi: '{{articleNumber}} ट्रैकिंग अपडेट: {{status}}।',
  },
  DELIVERY_CONFIRMATION: {
    version: 'v1',
    subject: 'Order Delivered',
    en: 'Order {{orderRef}} has been delivered.',
    ta: 'ஆர்டர் {{orderRef}} வெற்றிகரமாக வழங்கப்பட்டது.',
    hi: 'ऑर्डर {{orderRef}} डिलीवर हो गया है।',
  },
  FAILED_DELIVERY: {
    version: 'v1',
    subject: 'Delivery Attempt Update',
    en: 'Delivery attempt for {{orderRef}} was unsuccessful ({{reason}}).',
    ta: 'ஆர்டர் {{orderRef}} விநியோக முயற்சி தோல்வியடைந்தது ({{reason}}).',
    hi: 'ऑर्डर {{orderRef}} की डिलीवरी असफल रही ({{reason}})।',
  },
  CANCELLATION: {
    version: 'v1',
    subject: 'Order Cancelled',
    en: 'Order {{orderRef}} has been cancelled.',
    ta: 'ஆர்டர் {{orderRef}} ரத்து செய்யப்பட்டது.',
    hi: 'ऑर्डर {{orderRef}} रद्द कर दिया गया है।',
  },
  REFUND_CONFIRMATION: {
    version: 'v1',
    subject: 'Refund Processed',
    en: 'Refund of Rs.{{amount}} for {{ref}} has been initiated.',
    ta: '{{ref}} க்கான ரூ.{{amount}} திரும்பப் பெறும் செயல்முறை தொடங்கப்பட்டது.',
    hi: '{{ref}} के लिए रु.{{amount}} का रिफंड शुरू कर दिया गया है।',
  },
};

export function renderNotificationMessage(
  eventType: NotificationEventType,
  language: NotificationLang = 'en',
  variables: Record<string, string | number> = {}
): { subject: string; body: string; templateVersion: string } {
  const tpl = TEMPLATES[eventType];
  let body = tpl[language] || tpl.en;
  for (const [k, v] of Object.entries(variables)) {
    body = body.replaceAll(`{{${k}}}`, String(v));
  }
  return { subject: tpl.subject, body, templateVersion: tpl.version };
}

export function validateRecipient(channel: NotificationChannel, recipient: string): boolean {
  const clean = String(recipient || '').trim();
  if (channel === 'WHATSAPP') {
    const digits = clean.replace(/\D/g, '');
    return /^[6-9]\d{9}$/.test(digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits);
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

export async function dispatchTransactionalNotification(
  db: Firestore,
  req: NotificationDispatchRequest
): Promise<
  | { ok: true; duplicate: boolean; status: 'MOCK_DISPATCHED' | 'SANDBOX_DISPATCHED'; dispatchId: string }
  | { ok: false; code: string; error: string }
> {
  if (!req.consentGranted && req.channel === 'WHATSAPP') {
    return { ok: false, code: 'CONSENT_REQUIRED', error: 'WhatsApp notification requires explicit user consent.' };
  }
  if (!validateRecipient(req.channel, req.recipient)) {
    return { ok: false, code: 'INVALID_RECIPIENT', error: `Invalid ${req.channel} recipient.` };
  }

  const ref = db.collection('notificationDispatches').doc(req.idempotencyKey);
  const existing = await ref.get();
  if (existing.exists) {
    return {
      ok: true,
      duplicate: true,
      status: (existing.data()?.status as 'MOCK_DISPATCHED' | 'SANDBOX_DISPATCHED') || 'MOCK_DISPATCHED',
      dispatchId: existing.id,
    };
  }

  const rendered = renderNotificationMessage(req.eventType, req.language || 'en', req.variables);
  const mode = req.mode || 'mock';
  const status = mode === 'sandbox' ? 'SANDBOX_DISPATCHED' : 'MOCK_DISPATCHED';
  const nowIso = new Date().toISOString();

  await ref.set({
    eventType: req.eventType,
    channel: req.channel,
    language: req.language || 'en',
    templateVersion: rendered.templateVersion,
    recipientMasked:
      req.channel === 'WHATSAPP'
        ? `******${String(req.recipient).slice(-4)}`
        : String(req.recipient).replace(/(^.).*(@.*$)/, '$1***$2'),
    subject: rendered.subject,
    mode,
    status,
    retryCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return { ok: true, duplicate: false, status, dispatchId: ref.id };
}
