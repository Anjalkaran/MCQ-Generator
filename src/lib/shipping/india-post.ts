import type { Firestore } from 'firebase-admin/firestore';

export type ShipmentState =
  | 'PENDING_PACKING'
  | 'READY_TO_SHIP'
  | 'BOOKING_PENDING'
  | 'BOOKED'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED'
  | 'CANCELLED';

export type IndiaPostProductCode = 'SPEED_POST' | 'REGISTERED_PARCEL' | 'BUSINESS_PARCEL';

export interface IndiaPostCodConfig {
  enabled: boolean;
  confirmedByIndiaPost: boolean;
  eligibleProducts: IndiaPostProductCode[];
  minCodPaise: number;
  maxCodPaise: number;
  codFeeFlatPaise: number;
  otpRequired: boolean;
  /** Official India Post parameter names from 14.10.2026 Approach Doc */
  supportedParamKeys: Array<'codr_cod' | 'value_for_codr_cod' | 'COD' | 'CODVALUE'>;
}

export const DEFAULT_INDIA_POST_COD_CONFIG: IndiaPostCodConfig = {
  enabled: false,
  confirmedByIndiaPost: false,
  eligibleProducts: ['BUSINESS_PARCEL', 'SPEED_POST'],
  minCodPaise: 0,
  maxCodPaise: 0,
  codFeeFlatPaise: 0,
  otpRequired: false,
  supportedParamKeys: ['codr_cod', 'value_for_codr_cod', 'COD', 'CODVALUE'],
};

const EVENT_TO_STATE: Record<string, ShipmentState> = {
  ITEM_BOOKED: 'BOOKED',
  BOOKED: 'BOOKED',
  ITEM_DISPATCHED: 'DISPATCHED',
  DISPATCHED: 'DISPATCHED',
  IN_TRANSIT: 'IN_TRANSIT',
  ITEM_BAGGED: 'IN_TRANSIT',
  ITEM_RECEIVED: 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  ITEM_DELIVERED: 'DELIVERED',
  DELIVERED: 'DELIVERED',
  DELIVERY_ATTEMPTED_FAILED: 'DELIVERY_FAILED',
  DOOR_LOCKED: 'DELIVERY_FAILED',
  ADDRESSEE_REFUSED: 'DELIVERY_FAILED',
  RETURN_TO_SENDER: 'RETURNED',
  RTO_DELIVERED: 'RETURNED',
  ITEM_RETURNED: 'RETURNED',
  ITEM_CANCELLED: 'CANCELLED',
  CANCELLED: 'CANCELLED',
};

export function mapIndiaPostEventToState(
  rawEventCode: string,
  currentState: ShipmentState
): { state: ShipmentState; unknownEvent: boolean } {
  const normalized = String(rawEventCode || '').trim().toUpperCase().replace(/\s+/g, '_');
  const mapped = EVENT_TO_STATE[normalized];
  if (!mapped) {
    return { state: currentState, unknownEvent: true };
  }
  return { state: mapped, unknownEvent: false };
}

export function validatePinServiceability(
  pinCode: string,
  restrictedPinCodes: string[] = []
): { ok: true; pinCode: string } | { ok: false; code: string; error: string } {
  const pin = String(pinCode || '').trim();
  if (!/^[1-9]\d{5}$/.test(pin)) {
    return { ok: false, code: 'INVALID_PIN_CODE', error: 'PIN code must be a valid 6-digit Indian postal PIN.' };
  }
  if (restrictedPinCodes.includes(pin)) {
    return { ok: false, code: 'PIN_NOT_SERVICEABLE', error: `Delivery to PIN code ${pin} is currently unavailable.` };
  }
  return { ok: true, pinCode: pin };
}

export function buildCodBookingPayload(params: {
  product: IndiaPostProductCode;
  codAmountPaise: number;
  codConfig: IndiaPostCodConfig;
}):
  | {
      ok: true;
      codFields: { codr_cod: 'Y'; value_for_codr_cod: number; COD: 'Y'; CODVALUE: number };
      codFeePaise: number;
    }
  | { ok: false; code: string; error: string } {
  const { product, codAmountPaise, codConfig } = params;
  if (!codConfig.enabled) {
    return { ok: false, code: 'COD_DISABLED', error: 'Cash on Delivery is not currently enabled.' };
  }
  if (!codConfig.eligibleProducts.includes(product)) {
    return { ok: false, code: 'COD_PRODUCT_UNSUPPORTED', error: `COD is not enabled for ${product}.` };
  }
  if (!Number.isFinite(codAmountPaise) || codAmountPaise <= 0) {
    return { ok: false, code: 'INVALID_COD_AMOUNT', error: 'COD amount must be greater than zero.' };
  }
  if (codConfig.minCodPaise > 0 && codAmountPaise < codConfig.minCodPaise) {
    return { ok: false, code: 'COD_BELOW_MIN', error: 'COD amount is below the minimum eligible limit.' };
  }
  if (codConfig.maxCodPaise > 0 && codAmountPaise > codConfig.maxCodPaise) {
    return { ok: false, code: 'COD_EXCEEDS_MAX', error: 'COD amount exceeds the maximum eligible limit.' };
  }

  const rupees = Number((codAmountPaise / 100).toFixed(2));
  return {
    ok: true,
    codFields: {
      codr_cod: 'Y',
      value_for_codr_cod: rupees,
      COD: 'Y',
      CODVALUE: rupees,
    },
    codFeePaise: Math.max(0, Math.round(codConfig.codFeeFlatPaise || 0)),
  };
}

export interface ShipmentBookingInput {
  orderRef: string;
  idempotencyKey: string;
  product: IndiaPostProductCode;
  weightGrams: number;
  dimensionsCm?: { length: number; width: number; height: number };
  destinationPin: string;
  isCod: boolean;
  codAmountPaise?: number;
  mode: 'sandbox' | 'live';
  codConfig?: IndiaPostCodConfig;
}

export async function bookIndiaPostShipment(
  db: Firestore,
  input: ShipmentBookingInput
): Promise<
  | { ok: true; duplicate: boolean; booking: Record<string, any> }
  | { ok: false; status: number; code: string; error: string }
> {
  if (!input.orderRef || !input.idempotencyKey) {
    return { ok: false, status: 400, code: 'MISSING_BOOKING_KEY', error: 'orderRef and idempotencyKey are required.' };
  }
  if (!Number.isFinite(input.weightGrams) || input.weightGrams <= 0 || input.weightGrams > 35000) {
    return { ok: false, status: 400, code: 'INVALID_WEIGHT', error: 'Parcel weight must be between 1g and 35,000g.' };
  }
  const pinCheck = validatePinServiceability(input.destinationPin);
  if (!pinCheck.ok) {
    return { ok: false, status: 400, code: pinCheck.code, error: pinCheck.error };
  }

  const codConfig = input.codConfig || DEFAULT_INDIA_POST_COD_CONFIG;
  let codFields: Record<string, any> | null = null;
  if (input.isCod) {
    const codCheck = buildCodBookingPayload({
      product: input.product,
      codAmountPaise: Number(input.codAmountPaise || 0),
      codConfig,
    });
    if (!codCheck.ok) {
      return { ok: false, status: 400, code: codCheck.code, error: codCheck.error };
    }
    codFields = codCheck.codFields;
  }

  if (input.mode === 'live') {
    const hasCreds = Boolean(process.env.INDIA_POST_API_BASE_URL && process.env.INDIA_POST_API_KEY);
    if (!hasCreds || (input.isCod && !codConfig.confirmedByIndiaPost)) {
      return {
        ok: false,
        status: 503,
        code: 'AWAITING_INDIA_POST_CONFIRMATION',
        error: 'Live India Post API credentials or COD confirmation are not yet configured. Use manual fallback or sandbox mode.',
      };
    }
  }

  const bookingRef = db.collection('shipmentBookings').doc(input.idempotencyKey);
  const existing = await bookingRef.get();
  if (existing.exists) {
    return { ok: true, duplicate: true, booking: { id: existing.id, ...existing.data() } };
  }

  const nowIso = new Date().toISOString();
  const articleNumber = `IN${Date.now().toString().slice(-9)}IN`;
  const booking = {
    orderRef: input.orderRef,
    idempotencyKey: input.idempotencyKey,
    provider: 'INDIA_POST',
    mode: input.mode,
    product: input.product,
    articleNumber,
    weightGrams: input.weightGrams,
    dimensionsCm: input.dimensionsCm || null,
    destinationPin: pinCheck.pinCode,
    isCod: input.isCod,
    codAmountPaise: input.isCod ? Number(input.codAmountPaise || 0) : 0,
    codFields,
    state: 'BOOKED' as ShipmentState,
    events: [{ code: 'ITEM_BOOKED', state: 'BOOKED', at: nowIso, source: input.mode }],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await bookingRef.set(booking);
  return { ok: true, duplicate: false, booking };
}

export async function recordManualShipmentFallback(
  db: Firestore,
  params: {
    orderRef: string;
    articleNumber: string;
    product: IndiaPostProductCode;
    bookingDate: string;
    shippingChargesPaise: number;
    codAmountPaise: number;
    receiptKey?: string;
    actorEmail: string;
  }
) {
  const nowIso = new Date().toISOString();
  const docId = `manual-${params.orderRef}`;
  const payload = {
    orderRef: params.orderRef,
    provider: 'INDIA_POST_MANUAL',
    product: params.product,
    articleNumber: String(params.articleNumber || '').trim(),
    bookingDate: params.bookingDate,
    shippingChargesPaise: Math.max(0, Math.round(params.shippingChargesPaise || 0)),
    codAmountPaise: Math.max(0, Math.round(params.codAmountPaise || 0)),
    receiptKey: params.receiptKey || null,
    state: 'DISPATCHED' as ShipmentState,
    recordedBy: params.actorEmail,
    events: [{ code: 'MANUAL_DISPATCH', state: 'DISPATCHED', at: nowIso, actor: params.actorEmail }],
    updatedAt: nowIso,
  };
  await db.collection('shipmentBookings').doc(docId).set(payload, { merge: true });
  return payload;
}
