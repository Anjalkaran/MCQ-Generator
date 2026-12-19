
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

export function checkIsPro(userData: UserData | null, targetCategory?: string): boolean {
  if (!userData) return false;
  
  const adminEmail = userData.email;
  const isAdmin = adminEmail ? ADMIN_EMAILS.includes(adminEmail) : false;
  if (isAdmin) return true;

  // IP category is free for everyone
  if (targetCategory && targetCategory.toUpperCase() === 'IP') {
    return true;
  }

  const catUpper = userData.examCategory?.toUpperCase();
  const isProfessionalGroup = catUpper === 'GROUP B';
  
  if (isProfessionalGroup) {
    if (targetCategory) {
      return catUpper === targetCategory.toUpperCase();
    }
    return true;
  }

  if (!userData.isPro) {
    return false;
  }

  const proValidUntilDate = normalizeDate(userData.proValidUntil);
  if (proValidUntilDate && proValidUntilDate <= new Date()) {
    return false;
  }

  if (targetCategory) {
    const targetUpper = targetCategory.toUpperCase();
    if (targetUpper === 'IP' || targetUpper === 'GROUP B') {
      return catUpper === targetUpper;
    }
    const subCat = (userData.subscribedCategory || userData.examCategory || 'MTS').toUpperCase();
    // Honor advertised existing Pro benefits:
    // - MTS & Postman Pro grant access to both MTS and Postman
    // - PA Pro grants access to PA, Postman, and MTS
    if (subCat === 'PA') {
      return ['PA', 'POSTMAN', 'MTS'].includes(targetUpper);
    }
    if (subCat === 'MTS' || subCat === 'POSTMAN') {
      return ['MTS', 'POSTMAN'].includes(targetUpper);
    }
    if (subCat !== targetUpper) {
      return false;
    }
  }

  // Any paid/pro user has full access to all courses and features (if no targetCategory or matching category)
  return true;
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
