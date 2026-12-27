export type BookStatus = 'DRAFT' | 'PUBLISHED' | 'COMING_SOON' | 'OUT_OF_STOCK' | 'ARCHIVED';
export type BookLanguage = 'English' | 'Tamil' | 'Hindi' | 'Multilingual';
export type BookExamCode = 'MTS' | 'POSTMAN' | 'PA' | 'IP' | 'GENERAL';

export type BookPaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type BookFulfilmentStatus =
  | 'AWAITING_PROCESSING'
  | 'CONFIRMED'
  | 'PACKED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'RETURNED';

export interface BookCategoryConfig {
  id: string;
  name: string;
  slug: string;
  displayOrder: number;
  active: boolean;
  isDefault?: boolean;
}

export interface BookProduct {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  sku: string;
  categories: string[];
  examCategories: BookExamCode[];
  language: BookLanguage;
  authorOrPublisher: string;
  edition: string;
  publicationYear?: number | null;
  pageCount?: number | null;
  dimensions?: string;
  bindingType?: string;
  isbn?: string;
  packedWeightGrams: number;
  description: string;
  tableOfContents?: string;
  frontCoverKey?: string;
  frontCoverUrl?: string;
  backCoverKey?: string;
  backCoverUrl?: string;
  additionalImageKeys?: string[];
  additionalImageUrls?: string[];
  samplePdfKey?: string;
  mrpPaise: number;
  sellingPricePaise: number;
  stockQuantity: number;
  reservedQuantity?: number;
  lowStockThreshold: number;
  status: BookStatus;
  isFeatured?: boolean;
  isNewRelease?: boolean;
  isCombo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryAddress {
  id?: string;
  name: string;
  mobile: string;
  houseDetails: string;
  street: string;
  localityOrTown: string;
  district: string;
  state: string;
  pinCode: string;
  landmark?: string;
  isDefault?: boolean;
  updatedAt?: string;
}

export interface ShippingConfig {
  active: boolean;
  method: 'flat' | 'weight_based' | 'free_above';
  flatRatePaise: number;
  weightBaseGrams: number;
  weightBaseRatePaise: number;
  weightStepGrams: number;
  weightStepRatePaise: number;
  freeShippingThresholdPaise: number;
  restrictedPinCodes: string[];
  fulfilmentProviderLabel: string;
  shippingNote: string;
  updatedAt?: string;
}

export interface BookOffer {
  id: string;
  code: string;
  description?: string;
  discountType: 'fixed' | 'percentage';
  discountValue: number; // paise for fixed, 1-100 for percentage
  minOrderPaise: number;
  maxDiscountPaise?: number | null;
  usageLimit: number;
  usedCount: number;
  expiresAt?: string | null;
  active: boolean;
  applicableBookIds?: string[];
  createdAt: string;
}

export interface BookOrderItemSnapshot {
  bookId: string;
  sku: string;
  title: string;
  edition: string;
  language: BookLanguage;
  unitPricePaise: number;
  mrpPaise: number;
  quantity: number;
  packedWeightGrams: number;
  frontCoverUrl?: string;
}

export interface BookDispatchDetails {
  shippingProvider: string;
  trackingNumber: string;
  dispatchDate: string;
  trackingUrl?: string;
  deliveryNotes?: string;
}

export interface BookOrderStatusEvent {
  type: 'PAYMENT' | 'FULFILMENT' | 'DISPATCH' | 'ADMIN_NOTE';
  status: string;
  note: string;
  actor: string;
  at: string;
}

export interface BookOrder {
  id: string;
  orderRef: string;
  orderType: 'BOOK_ORDER';
  userId: string;
  customerEmail: string;
  items: BookOrderItemSnapshot[];
  subtotalPaise: number;
  discountPaise: number;
  appliedCouponCode?: string | null;
  shippingPaise: number;
  codFeePaise?: number;
  taxPaise?: number;
  paymentMethod?: 'RAZORPAY_PREPAID' | 'INDIA_POST_COD';
  manualShippingAdjustmentPaise: number;
  totalAmountPaise: number;
  totalPackedWeightGrams: number;
  deliveryAddress: DeliveryAddress;
  paymentStatus: BookPaymentStatus;
  fulfilmentStatus: BookFulfilmentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  dispatchDetails?: BookDispatchDetails | null;
  statusHistory: BookOrderStatusEvent[];
  stockDeducted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_BOOK_CATEGORIES: BookCategoryConfig[] = [
  { id: 'gds-to-mts', name: 'GDS to MTS', slug: 'gds-to-mts', displayOrder: 1, active: true, isDefault: true },
  { id: 'postman-mg', name: 'Postman / Mail Guard', slug: 'postman-mg', displayOrder: 2, active: true, isDefault: true },
  { id: 'pa-sa', name: 'Postal Assistant / Sorting Assistant', slug: 'pa-sa', displayOrder: 3, active: true, isDefault: true },
  { id: 'postal-knowledge', name: 'Postal Knowledge', slug: 'postal-knowledge', displayOrder: 4, active: true, isDefault: true },
  { id: 'general-awareness', name: 'General Awareness', slug: 'general-awareness', displayOrder: 5, active: true, isDefault: true },
  { id: 'arithmetic', name: 'Arithmetic', slug: 'arithmetic', displayOrder: 6, active: true, isDefault: true },
  { id: 'reasoning', name: 'Reasoning', slug: 'reasoning', displayOrder: 7, active: true, isDefault: true },
  { id: 'pyq-papers', name: 'Previous Year Question Papers', slug: 'pyq-papers', displayOrder: 8, active: true, isDefault: true },
  { id: 'model-question-banks', name: 'Model Question Banks', slug: 'model-question-banks', displayOrder: 9, active: true, isDefault: true },
  { id: 'book-combos', name: 'Book Combos', slug: 'book-combos', displayOrder: 10, active: true, isDefault: true },
];

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  active: false, // Configurable and inactive until owner approves rates
  method: 'flat',
  flatRatePaise: 0,
  weightBaseGrams: 500,
  weightBaseRatePaise: 0,
  weightStepGrams: 500,
  weightStepRatePaise: 0,
  freeShippingThresholdPaise: 0,
  restrictedPinCodes: [],
  fulfilmentProviderLabel: 'India Post Registered / Speed Post (Manual Dispatch)',
  shippingNote: 'Shipping rates are configured by Admin. Dispatched via India Post with manual tracking updates.',
};

export const BOOKSTORE_RESERVATION_TTL_MS = 15 * 60 * 1000;
