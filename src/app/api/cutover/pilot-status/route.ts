import { NextRequest, NextResponse } from 'next/server';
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

  return NextResponse.json({
    allowed: true,
    academyV2PublicEnabled: auth.flags.academyV2PublicEnabled,
    r2ProdBucketReady: auth.flags.r2ProdBucketReady,
  });
}
