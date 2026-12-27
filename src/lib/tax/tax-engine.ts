import type { Firestore } from 'firebase-admin/firestore';

export type TaxProductCategory =
  | 'PRINTED_BOOK'
  | 'TEST_BATCH'
  | 'COMPLETE_COURSE'
  | 'SHIPPING'
  | 'COD_FEE';

export type TaxCalculationMode = 'INCLUSIVE' | 'EXCLUSIVE';

export interface ProductTaxRule {
  category: TaxProductCategory;
  gstRateBps: number; // Basis points: 500 = 5%, 1800 = 18%, 0 = 0%
  hsnOrSac: string;
  taxMode: TaxCalculationMode;
  exempt: boolean;
}

export interface TaxConfig {
  accountantApproved: boolean;
  businessLegalName: string;
  gstin: string;
  sellerState: string;
  taxExemptEntity: boolean;
  rules: Record<TaxProductCategory, ProductTaxRule>;
  updatedAt?: string;
}

export const DEFAULT_UNAPPROVED_TAX_CONFIG: TaxConfig = {
  accountantApproved: false,
  businessLegalName: 'Anjalkaran Academy (Pending Confirmation)',
  gstin: '',
  sellerState: 'Tamil Nadu',
  taxExemptEntity: false,
  rules: {
    PRINTED_BOOK: { category: 'PRINTED_BOOK', gstRateBps: 0, hsnOrSac: '', taxMode: 'INCLUSIVE', exempt: false },
    TEST_BATCH: { category: 'TEST_BATCH', gstRateBps: 0, hsnOrSac: '', taxMode: 'INCLUSIVE', exempt: false },
    COMPLETE_COURSE: { category: 'COMPLETE_COURSE', gstRateBps: 0, hsnOrSac: '', taxMode: 'INCLUSIVE', exempt: false },
    SHIPPING: { category: 'SHIPPING', gstRateBps: 0, hsnOrSac: '', taxMode: 'INCLUSIVE', exempt: false },
    COD_FEE: { category: 'COD_FEE', gstRateBps: 0, hsnOrSac: '', taxMode: 'INCLUSIVE', exempt: false },
  },
};

export interface LineTaxResult {
  category: TaxProductCategory;
  grossPaise: number;
  taxablePaise: number;
  taxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  gstRateBps: number;
  hsnOrSac: string;
}

export function calculateLineTax(params: {
  amountPaise: number;
  discountPaise?: number;
  rule: ProductTaxRule;
  sellerState: string;
  customerState: string;
}): LineTaxResult {
  const netInput = Math.max(0, Math.round(params.amountPaise - (params.discountPaise || 0)));
  const rateBps = params.rule.exempt ? 0 : Math.max(0, Math.round(params.rule.gstRateBps || 0));

  let taxablePaise = netInput;
  let taxPaise = 0;
  let totalPaise = netInput;

  if (rateBps > 0) {
    if (params.rule.taxMode === 'INCLUSIVE') {
      taxablePaise = Math.round((netInput * 10000) / (10000 + rateBps));
      taxPaise = netInput - taxablePaise;
      totalPaise = netInput;
    } else {
      taxablePaise = netInput;
      taxPaise = Math.round((netInput * rateBps) / 10000);
      totalPaise = taxablePaise + taxPaise;
    }
  }

  const sameState =
    String(params.sellerState || '').trim().toLowerCase() ===
    String(params.customerState || '').trim().toLowerCase();

  const cgstPaise = sameState ? Math.floor(taxPaise / 2) : 0;
  const sgstPaise = sameState ? taxPaise - cgstPaise : 0;
  const igstPaise = sameState ? 0 : taxPaise;

  return {
    category: params.rule.category,
    grossPaise: Math.round(params.amountPaise),
    taxablePaise,
    taxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalPaise,
    gstRateBps: rateBps,
    hsnOrSac: params.rule.hsnOrSac || '',
  };
}

export function assertTaxConfigApprovedForLive(config: TaxConfig): { ok: true } | { ok: false; code: string; error: string } {
  if (!config.accountantApproved) {
    return {
      ok: false,
      code: 'TAX_CONFIG_PENDING_ACCOUNTANT_APPROVAL',
      error: 'Live commercial activation is blocked until the accountant approves GST/tax configuration.',
    };
  }
  if (!config.taxExemptEntity && !String(config.gstin || '').trim()) {
    return {
      ok: false,
      code: 'MISSING_GSTIN_OR_EXEMPTION',
      error: 'GSTIN or explicit tax-exempt confirmation is required.',
    };
  }
  return { ok: true };
}

export async function allocateNextInvoiceNumber(
  db: Firestore,
  params: { financialYear: string; kind: 'INVOICE' | 'CREDIT_NOTE'; isTestMode: boolean }
): Promise<string> {
  const counterId = `${params.isTestMode ? 'TEST_' : ''}${params.kind}_${params.financialYear}`;
  const counterRef = db.collection('invoiceCounters').doc(counterId);
  const seq = await db.runTransaction(async (tx) => {
    const snap = await tx.get(counterRef);
    const next = (snap.exists ? Number(snap.data()?.lastSeq || 0) : 0) + 1;
    tx.set(counterRef, { lastSeq: next, updatedAt: new Date().toISOString() }, { merge: true });
    return next;
  });
  const prefix = params.kind === 'CREDIT_NOTE' ? 'CN' : 'INV';
  const testPrefix = params.isTestMode ? 'TEST-' : '';
  return `${testPrefix}${prefix}-${params.financialYear}-${String(seq).padStart(5, '0')}`;
}
