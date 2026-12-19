import type { SubscriptionPlanConfig } from '@/lib/types-v2';

/**
 * Authoritative Subscription Plan & Entitlement Catalog.
 * - Live plans preserve 100% of existing production pricing and benefits.
 * - Draft Premium plans (isLive: false) require explicit owner approval before activation.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanConfig[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tier: 'free',
    priceInr: 0,
    validityType: 'fixed_days',
    validityDays: 0,
    examEntitlements: ['MTS', 'POSTMAN', 'PA', 'IP', 'GROUP B'],
    features: {
      videoAccess: 'free_only',
      premiumPdfAccess: false,
      mcqAccess: false,
      dailyTests: true,
      weeklyTests: false,
      mockTests: false,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: true,
    isOneTimePurchase: true,
    description: 'Explore syllabus, watch free demonstration classes, and read starter study guides.',
  },
  {
    id: 'mts_monthly',
    name: 'MTS Monthly Pro',
    tier: 'pro',
    priceInr: 99,
    validityType: 'calendar_month',
    validityDays: 30,
    examEntitlements: ['MTS', 'POSTMAN'],
    features: {
      videoAccess: 'free_only',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: true,
    isOneTimePurchase: true,
    description: 'Unlimited topic MCQs, mock tests, and exam history for MTS & Postman.',
  },
  {
    id: 'postman_monthly',
    name: 'Postman / MG Monthly Pro',
    tier: 'pro',
    priceInr: 99,
    validityType: 'calendar_month',
    validityDays: 30,
    examEntitlements: ['MTS', 'POSTMAN'],
    features: {
      videoAccess: 'free_only',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: true,
    isOneTimePurchase: true,
    description: 'Unlimited topic MCQs, mock tests, and exam history for Postman/Mail Guard & MTS.',
  },
  {
    id: 'pa_monthly',
    name: 'PA / SA Monthly Pro',
    tier: 'pro',
    priceInr: 199,
    validityType: 'calendar_month',
    validityDays: 30,
    examEntitlements: ['MTS', 'POSTMAN', 'PA'],
    features: {
      videoAccess: 'free_only',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: true,
    isOneTimePurchase: true,
    description: 'Full access to PA/SA, Postman & MTS topic MCQs, mock tests, and performance history.',
  },

  // =========================================================================
  // DRAFT PREMIUM PLANS — Configurable proposals; NOT active for live billing
  // until explicit owner approval (Section 17).
  // =========================================================================
  {
    id: 'premium_30d',
    name: 'Premium 30 Days (Draft)',
    tier: 'premium',
    priceInr: 199,
    validityType: 'fixed_days',
    validityDays: 30,
    examEntitlements: ['MTS', 'POSTMAN', 'PA'],
    features: {
      videoAccess: 'all_premium',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: false,
    isOneTimePurchase: true,
    description: 'All Pro benefits plus Protected Premium Video Classes (English, Tamil & Hindi) for 30 days.',
  },
  {
    id: 'premium_90d',
    name: 'Premium 90 Days (Draft)',
    tier: 'premium',
    priceInr: 499,
    validityType: 'fixed_days',
    validityDays: 90,
    examEntitlements: ['MTS', 'POSTMAN', 'PA'],
    features: {
      videoAccess: 'all_premium',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: false,
    isOneTimePurchase: true,
    description: '90-day fixed validity with protected trilingual video classes and full mock test suite.',
  },
  {
    id: 'premium_180d',
    name: 'Premium 180 Days (Draft)',
    tier: 'premium',
    priceInr: 899,
    validityType: 'fixed_days',
    validityDays: 180,
    examEntitlements: ['MTS', 'POSTMAN', 'PA'],
    features: {
      videoAccess: 'all_premium',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: false,
    isOneTimePurchase: true,
    description: '6-month comprehensive preparation with protected video classes, notes, and MCQs.',
  },
  {
    id: 'premium_365d',
    name: 'Premium 365 Days (Draft)',
    tier: 'premium',
    priceInr: 1499,
    validityType: 'fixed_days',
    validityDays: 365,
    examEntitlements: ['MTS', 'POSTMAN', 'PA'],
    features: {
      videoAccess: 'all_premium',
      premiumPdfAccess: true,
      mcqAccess: true,
      dailyTests: true,
      weeklyTests: true,
      mockTests: true,
      examHistory: true,
      analytics: true,
      aiDoubts: true,
    },
    isLive: false,
    isOneTimePurchase: true,
    description: 'Full-year preparation covering protected video classes, revision PDFs, PYQs & mock tests.',
  },
];

export function getPlanById(planId: string): SubscriptionPlanConfig | undefined {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId);
}

export function calculatePlanExpiry(plan: SubscriptionPlanConfig, baseDate = new Date()): Date {
  const expiry = new Date(baseDate.getTime());
  if (plan.validityType === 'calendar_month') {
    expiry.setMonth(expiry.getMonth() + 1);
  } else {
    expiry.setDate(expiry.getDate() + (plan.validityDays || 30));
  }
  return expiry;
}
