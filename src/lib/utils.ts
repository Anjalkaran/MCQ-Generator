
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { ADMIN_EMAILS } from "./constants"
import type { UserData } from "./types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function normalizeDate(date: any): Date | null {
  if (!date) return null;

  // 1. If it's already a valid Date object
  if (date instanceof Date) {
    return isNaN(date.getTime()) ? null : date;
  }

  // 2. If it's a Firestore Timestamp (via .toDate() check)
  if (typeof date.toDate === 'function') {
    return date.toDate();
  }

  // 3. If it's a Firestore Timestamp object structure (supporting both seconds and _seconds)
  if (typeof date === 'object') {
    const seconds = 'seconds' in date ? date.seconds : ('_seconds' in date ? date._seconds : null);
    const numSeconds = seconds !== null ? Number(seconds) : NaN;
    if (!isNaN(numSeconds)) {
      return new Date(numSeconds * 1000);
    }
  }

  // 4. If it's a string
  if (typeof date === 'string') {
    // try dd/MM/yyyy or dd-MM-yyyy format first
    const parts = date.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (parts) {
      const isoDate = `${parts[3]}-${parts[2]}-${parts[1]}T00:00:00.000Z`;
      const d = new Date(isoDate);
      if (!isNaN(d.getTime())) return d;
    }
    
    // standard date string
    const d = new Date(date);
    if (!isNaN(d.getTime())) return d;
  }

  // 5. If it's a number (milliseconds)
  if (typeof date === 'number') {
    const d = new Date(date);
    if (!isNaN(d.getTime())) return d;
  }

  return null;
}

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

import { resolveExamEntitlement, hasAnyActiveMcqAccess } from '@/lib/subscriptions/entitlements';

export function checkIsPro(userData: UserData | null, targetCategory?: string): boolean {
  if (!userData) return false;

  const adminEmail = userData.email;
  const isAdmin = adminEmail ? ADMIN_EMAILS.includes(adminEmail) : false;
  if (isAdmin) return true;

  if (targetCategory && targetCategory.toUpperCase() === 'IP') {
    return true;
  }

  const catUpper = userData.examCategory?.toUpperCase();
  if (catUpper === 'GROUP B') {
    if (targetCategory) {
      return catUpper === targetCategory.toUpperCase();
    }
    return true;
  }

  return hasAnyActiveMcqAccess(userData as any, targetCategory);
}

export function formatReadableDate(date: any): string {
  const d = normalizeDate(date);
  if (!d) return '';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export interface MembershipSummary {
  tier: 'free' | 'pro' | 'premium' | 'expired';
  label: string;
  shortLabel: string;
  hasTestSeriesAccess: boolean;
  hasVideoAccess: boolean;
  isExpired: boolean;
  validUntil: Date | null;
  validUntilLabel: string;
}

export function getMembershipSummary(
  userData: (UserData & { planTier?: string }) | null,
  targetCategory?: string
): MembershipSummary {
  const validUntil = normalizeDate(userData?.proValidUntil);
  const validUntilLabel = validUntil ? formatReadableDate(validUntil) : '';

  if (!userData) {
    return {
      tier: 'free',
      label: 'Free Account',
      shortLabel: 'Free Account',
      hasTestSeriesAccess: false,
      hasVideoAccess: false,
      isExpired: false,
      validUntil: null,
      validUntilLabel: '',
    };
  }

  const isAdmin = userData.email ? ADMIN_EMAILS.includes(userData.email) : false;
  if (isAdmin) {
    return {
      tier: 'premium',
      label: 'Premium — Video + Test Series',
      shortLabel: 'Premium',
      hasTestSeriesAccess: true,
      hasVideoAccess: true,
      isExpired: false,
      validUntil,
      validUntilLabel: validUntilLabel || 'Admin Access',
    };
  }

  const now = new Date();
  const isExpired = Boolean(validUntil && validUntil <= now);
  const activePro = checkIsPro(userData, targetCategory);

  if (isExpired && !activePro) {
    return {
      tier: 'expired',
      label: 'Subscription Expired',
      shortLabel: 'Expired',
      hasTestSeriesAccess: false,
      hasVideoAccess: false,
      isExpired: true,
      validUntil,
      validUntilLabel,
    };
  }

  if (activePro) {
    const resolved = resolveExamEntitlement(userData as any, targetCategory || userData.subscribedCategory || userData.examCategory || 'MTS');
    if (resolved.hasVideoAccess) {
      return {
        tier: 'premium',
        label: resolved.isLegacy ? 'Premium — Video + Test Series' : `${resolved.examCategory} Complete Course`,
        shortLabel: resolved.isLegacy ? 'Premium' : 'Complete Course',
        hasTestSeriesAccess: true,
        hasVideoAccess: true,
        isExpired: false,
        validUntil: resolved.validUntil || validUntil,
        validUntilLabel: resolved.validityLabel || validUntilLabel,
      };
    }
    return {
      tier: 'pro',
      label: resolved.isLegacy ? 'Pro — Test Series' : `${resolved.examCategory} Test Batch`,
      shortLabel: resolved.isLegacy ? 'Pro' : 'Test Batch',
      hasTestSeriesAccess: true,
      hasVideoAccess: false,
      isExpired: false,
      validUntil: resolved.validUntil || validUntil,
      validUntilLabel: resolved.validityLabel || validUntilLabel,
    };
  }

  return {
    tier: 'free',
    label: 'Free Account',
    shortLabel: 'Free Account',
    hasTestSeriesAccess: false,
    hasVideoAccess: false,
    isExpired: false,
    validUntil: null,
    validUntilLabel: '',
  };
}

export function getAllowedExams(userData: UserData | null): string[] {
  if (!userData) return [];
  
  const isPro = checkIsPro(userData);
  if (!isPro) {
    return [userData.examCategory];
  }

  // Any paid/pro user has access to all courses
  return ["MTS", "POSTMAN", "PA", "IP", "GROUP B"];
}
