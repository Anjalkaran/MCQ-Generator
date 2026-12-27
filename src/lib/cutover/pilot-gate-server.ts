import { NextRequest } from 'next/server';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase-admin';
import {
  DEFAULT_CUTOVER_FLAGS,
  isUserAllowedInAcademyV2Pilot,
  type CutoverFlags,
} from '@/lib/cutover/pilot-gate';

export async function loadServerCutoverFlags(): Promise<CutoverFlags> {
  try {
    const db = getFirebaseDb();
    const snap = await db.collection('appConfig').doc('cutoverFlags').get();
    if (!snap.exists) {
      return { ...DEFAULT_CUTOVER_FLAGS };
    }
    const data = snap.data() || {};
    return {
      academyV2PublicEnabled:
        typeof data.academyV2PublicEnabled === 'boolean'
          ? data.academyV2PublicEnabled
          : DEFAULT_CUTOVER_FLAGS.academyV2PublicEnabled,
      pilotAllowlistEmails: Array.isArray(data.pilotAllowlistEmails)
        ? data.pilotAllowlistEmails.filter((e): e is string => typeof e === 'string')
        : DEFAULT_CUTOVER_FLAGS.pilotAllowlistEmails,
      r2ProdBucketReady:
        typeof data.r2ProdBucketReady === 'boolean'
          ? data.r2ProdBucketReady
          : DEFAULT_CUTOVER_FLAGS.r2ProdBucketReady,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
  } catch {
    // Fail closed to safe defaults on any configuration/database error
    return { ...DEFAULT_CUTOVER_FLAGS };
  }
}

export type PilotAuthResult =
  | { ok: true; uid: string; email: string; flags: CutoverFlags }
  | { ok: false; status: 401 | 403; code: string; error: string };

/**
 * Verifies Firebase Auth ID token (with revocation check) and enforces Academy 2.0 pilot gate.
 * Fail-closed: any missing/invalid/expired token or non-allowlisted user is denied.
 */
export async function verifyPilotAccessFromRequest(
  req: NextRequest,
  overrideFlags?: CutoverFlags
): Promise<PilotAuthResult> {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Verified Firebase Authentication token is required.',
    };
  }

  let decoded: { uid: string; email?: string };
  try {
    decoded = await getFirebaseAuth().verifyIdToken(token, true);
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_OR_EXPIRED_TOKEN',
      error: 'Authentication token is invalid, expired, or revoked.',
    };
  }

  const email = String(decoded.email || '').trim().toLowerCase();
  const flags = overrideFlags || (await loadServerCutoverFlags());

  if (!isUserAllowedInAcademyV2Pilot(email, flags)) {
    return {
      ok: false,
      status: 403,
      code: 'PILOT_ACCESS_REQUIRED',
      error: 'Academy 2.0 is currently restricted to approved internal pilot accounts.',
    };
  }

  return { ok: true, uid: decoded.uid, email, flags };
}
