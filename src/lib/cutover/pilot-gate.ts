import { ADMIN_EMAILS } from '@/lib/constants';

export interface CutoverFlags {
  academyV2PublicEnabled: boolean;
  pilotAllowlistEmails: string[];
  r2ProdBucketReady: boolean;
  updatedAt?: string;
}

export const DEFAULT_CUTOVER_FLAGS: CutoverFlags = {
  academyV2PublicEnabled: false,
  pilotAllowlistEmails: ['shanmugasundaram.tsm@gmail.com'],
  r2ProdBucketReady: true,
};

export function isUserAllowedInAcademyV2Pilot(
  email: string | null | undefined,
  flags: CutoverFlags = DEFAULT_CUTOVER_FLAGS
): boolean {
  if (flags.academyV2PublicEnabled) return true;
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  if (ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(normalized)) return true;
  return flags.pilotAllowlistEmails.map((e) => e.trim().toLowerCase()).includes(normalized);
}

/**
 * H3.3: Internal pilot lessons (A-EP001, B-MATH-EP002) remain restricted to pilot allowlist / admins
 * even when academyV2PublicEnabled is turned on for public syllabus MCQs.
 */
export function isPilotLessonAllowedForUser(
  email: string | null | undefined,
  isInternalPilot: boolean,
  flags: CutoverFlags = DEFAULT_CUTOVER_FLAGS
): boolean {
  if (!isUserAllowedInAcademyV2Pilot(email, flags)) return false;
  if (!isInternalPilot) return true;
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  if (ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(normalized)) return true;
  return flags.pilotAllowlistEmails.map((e) => e.trim().toLowerCase()).includes(normalized);
}
