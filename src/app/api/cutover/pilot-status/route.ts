import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_EMAILS } from '@/lib/constants';
import { verifyPilotAccessFromRequest } from '@/lib/cutover/pilot-gate-server';

export const runtime = 'nodejs';

/**
 * Server-verified Academy 2.0 pilot status endpoint.
 * Never exposes pilotAllowlistEmails; fails closed for unauthenticated/non-pilot users.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyPilotAccessFromRequest(req);
  if (!auth.ok) {
    return NextResponse.json(
      { allowed: false, code: auth.code, error: auth.error },
      { status: auth.status }
    );
  }

  const emailLower = String(auth.email || '').trim().toLowerCase();
  const isPilotAllowlisted =
    ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower) ||
    auth.flags.pilotAllowlistEmails.map((e) => e.trim().toLowerCase()).includes(emailLower);

  return NextResponse.json({
    allowed: true,
    isPilotAllowlisted,
    academyV2PublicEnabled: auth.flags.academyV2PublicEnabled,
    r2ProdBucketReady: auth.flags.r2ProdBucketReady,
  });
}
