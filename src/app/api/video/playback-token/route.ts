import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { getVideoProvider } from '@/lib/video/provider';
import { ADMIN_EMAILS } from '@/lib/constants';
import { normalizeDate } from '@/lib/utils';
import { resolveExamEntitlement } from '@/lib/subscriptions/entitlements';
import { verifyPilotAccessFromRequest } from '@/lib/cutover/pilot-gate-server';
import type { VideoProviderType } from '@/lib/types-v2';

export const runtime = 'nodejs';

// In-memory sliding-window rate limiter per user (max 20 playback token requests / 60s)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const playbackRateBuckets = new Map<string, number[]>();

function checkPlaybackRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = (playbackRateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_REQUESTS) {
    const oldest = prev[0] || now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }
  prev.push(now);
  playbackRateBuckets.set(key, prev);
  return { allowed: true, retryAfterSec: 0 };
}

function isSafeObjectKey(key: string): boolean {
  if (!key || key.length > 512) return false;
  if (key.startsWith('/') || key.includes('..') || key.includes('\\') || /[\x00-\x1f]/.test(key)) return false;
  return true;
}

function extractRegisteredAssetIds(lessonData: Record<string, any>): Set<string> {
  const allowed = new Set<string>();
  const variants = lessonData?.variants;
  if (variants && typeof variants === 'object') {
    for (const v of Object.values(variants) as Array<Record<string, any>>) {
      if (v && typeof v === 'object') {
        if (typeof v.providerAssetId === 'string' && v.providerAssetId.trim()) allowed.add(v.providerAssetId.trim());
        if (typeof v.lowDataAssetId === 'string' && v.lowDataAssetId.trim()) allowed.add(v.lowDataAssetId.trim());
        if (typeof v.assetId === 'string' && v.assetId.trim()) allowed.add(v.assetId.trim());
      }
    }
  }
  if (typeof lessonData?.providerAssetId === 'string' && lessonData.providerAssetId.trim()) {
    allowed.add(lessonData.providerAssetId.trim());
  }
  return allowed;
}

/**
 * Protected Video Playback Token API
 * Implements the 11-step protected playback verification flow:
 * 1. Validate request & user authentication
 * 2. Verify account status, exam entitlement, subscription status & expiry
 * 3. Enforce configurable device/concurrency policy (2 devices / 1 simultaneous stream)
 * 4. Issue short-lived signed playback descriptor with opaque watermark reference
 */
export async function POST(req: NextRequest) {
  try {
    const pilotAuth = await verifyPilotAccessFromRequest(req);
    if (!pilotAuth.ok) {
      return NextResponse.json(
        { authorized: false, code: pilotAuth.code, error: pilotAuth.error },
        { status: pilotAuth.status }
      );
    }

    const body = await req.json();
    const {
      userId: requestedUserId,
      lessonId,
      assetId,
      provider = 'cloudflare_stream',
      accessTier = 'premium',
      examCategory = 'MTS',
      deviceId,
    } = body as {
      userId?: string;
      lessonId?: string;
      assetId?: string;
      provider?: VideoProviderType;
      accessTier?: 'free' | 'premium';
      examCategory?: string;
      deviceId?: string;
    };

    if (requestedUserId && requestedUserId !== pilotAuth.uid) {
      return NextResponse.json(
        {
          authorized: false,
          code: 'SPOOFED_IDENTITY_DENIED',
          error: 'Authenticated user identity mismatch.',
        },
        { status: 403 }
      );
    }

    const userId = pilotAuth.uid;

    if (!assetId) {
      return NextResponse.json(
        { authorized: false, error: 'Video asset reference is required.' },
        { status: 400 }
      );
    }

    if (!isSafeObjectKey(assetId)) {
      return NextResponse.json(
        { authorized: false, code: 'INVALID_ASSET_KEY', error: 'Invalid video asset key.' },
        { status: 400 }
      );
    }

    const rateKey = `${userId}:${req.headers.get('x-forwarded-for') || 'local'}`;
    const rate = checkPlaybackRateLimit(rateKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          authorized: false,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: 'Too many playback requests. Please wait a moment and try again.',
        },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const db = getFirebaseDb();

    // Server-authoritative lesson lookup (prevents client-side accessTier downgrade & arbitrary R2 key signing)
    let effectiveAccessTier: 'free' | 'premium' = accessTier;
    let lessonData: Record<string, any> | null = null;
    if (lessonId) {
      const lessonSnap = await db.collection('lessons').doc(lessonId).get();
      if (lessonSnap.exists) {
        lessonData = lessonSnap.data() || {};
        if (lessonData.accessTier === 'premium' || lessonData.accessTier === 'free') {
          effectiveAccessTier = lessonData.accessTier;
        }
      } else if (provider === 'cloudflare_r2') {
        return NextResponse.json(
          { authorized: false, code: 'LESSON_NOT_FOUND', error: 'Requested lesson was not found.' },
          { status: 404 }
        );
      }
    } else if (provider === 'cloudflare_r2') {
      return NextResponse.json(
        { authorized: false, code: 'ARBITRARY_OBJECT_KEY_DENIED', error: 'Direct signing of arbitrary R2 object keys without a registered lesson is not permitted.' },
        { status: 403 }
      );
    }

    // H3.3: Internal pilot lessons (A-EP001, B-MATH-EP002) remain restricted to pilot allowlist / admins
    // even after academyV2PublicEnabled becomes true for syllabus MCQs.
    if (lessonData && (lessonData.isInternalPilot === true || lessonData.pilotOnly === true)) {
      const emailLower = String(pilotAuth.email || '').trim().toLowerCase();
      const isPilotUser =
        ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(emailLower) ||
        pilotAuth.flags.pilotAllowlistEmails.map((e) => e.trim().toLowerCase()).includes(emailLower);
      if (!isPilotUser) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'PILOT_CONTENT_RESTRICTED',
            error: 'This classroom pilot lesson is restricted to approved internal pilot accounts.',
          },
          { status: 403 }
        );
      }
    }

    // Prevent arbitrary R2 object-key signing: assetId MUST match a registered variant on the lesson
    if (provider === 'cloudflare_r2' && lessonData) {
      const registeredKeys = extractRegisteredAssetIds(lessonData);
      if (registeredKeys.size === 0 || !registeredKeys.has(assetId.trim())) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'ARBITRARY_OBJECT_KEY_DENIED',
            error: 'Requested video asset is not registered to this lesson.',
          },
          { status: 403 }
        );
      }
    }

    // Free classes (including existing YouTube classes) are permitted for any signed-in student
    if (effectiveAccessTier === 'free') {
      const adapter = getVideoProvider(provider === 'youtube' ? 'youtube' : provider === 'cloudflare_r2' ? 'cloudflare_r2' : 'mock_staging');
      const ttlSeconds = provider === 'cloudflare_r2' ? Number(process.env.R2_SIGNED_URL_TTL_SECONDS || 600) : 3600;
      const playback = await adapter.generateSignedPlayback({
        assetId,
        userRef: userId,
        ttlSeconds,
      });
      let captionsUrl: string | undefined;
      if (provider === 'cloudflare_r2' && lessonData?.variants && typeof lessonData.variants === 'object') {
        const matchingVariant = (Object.values(lessonData.variants) as Array<Record<string, any>>).find(
          (v) => v && (v.providerAssetId === assetId.trim() || v.lowDataAssetId === assetId.trim() || v.assetId === assetId.trim())
        );
        if (typeof matchingVariant?.subtitleObjectKey === 'string' && matchingVariant.subtitleObjectKey.trim()) {
          const subSigned = await adapter.generateSignedPlayback({
            assetId: matchingVariant.subtitleObjectKey.trim(),
            userRef: userId,
            ttlSeconds,
          });
          captionsUrl = subSigned.playbackUrl;
        }
      }
      return NextResponse.json({
        authorized: true,
        accessTier: 'free',
        ...playback,
        ...(captionsUrl ? { captionsUrl } : {}),
      });
    }

    // Premium protected playback: server-side verification against Firestore
    const userSnap = await db.collection('users').doc(userId).get();

    if (!userSnap.exists) {
      return NextResponse.json(
        { authorized: false, code: 'ACCOUNT_NOT_FOUND', error: 'Student account not found.' },
        { status: 401 }
      );
    }

    const userData = userSnap.data() || {};
    const isAdmin = Boolean(userData.email && ADMIN_EMAILS.includes(userData.email));

    // Check account revocation / disabled state
    if (!isAdmin && (userData.disabled === true || userData.accountStatus === 'revoked')) {
      return NextResponse.json(
        {
          authorized: false,
          code: 'ACCOUNT_REVOKED',
          error: 'This account is currently restricted. Please contact Academy support.',
        },
        { status: 403 }
      );
    }

    // Check lesson publication state (non-admins can NEVER play DRAFT/ARCHIVED lessons or unpublished variants)
    if (!isAdmin && lessonData) {
      if (lessonData.status && lessonData.status !== 'PUBLISHED') {
        return NextResponse.json(
          {
            authorized: false,
            code: 'LESSON_UNPUBLISHED',
            error: 'This lesson is not published yet.',
          },
          { status: 403 }
        );
      }
      const variantsObj = lessonData.variants && typeof lessonData.variants === 'object' ? Object.values(lessonData.variants) : [];
      const matchingVariant = variantsObj.find(
        (v: any) => v && (v.providerAssetId === assetId.trim() || v.assetId === assetId.trim())
      ) as Record<string, any> | undefined;
      if (matchingVariant && matchingVariant.status && matchingVariant.status !== 'PUBLISHED') {
        return NextResponse.json(
          {
            authorized: false,
            code: 'LESSON_UNPUBLISHED',
            error: 'This language version is not published yet.',
          },
          { status: 403 }
        );
      }
    }

    if (!isAdmin) {
      const lessonExams: string[] = Array.isArray(lessonData?.examCategories) && lessonData.examCategories.length > 0
        ? lessonData.examCategories.map((e: any) => String(e).toUpperCase())
        : [String(lessonData?.examCategory || examCategory || 'MTS').toUpperCase()];

      const resolvedCandidates = lessonExams.map((ex) => ({
        exam: ex,
        resolved: resolveExamEntitlement(userData, ex),
      }));

      const granted = resolvedCandidates.find((c) => c.resolved.hasVideoAccess);
      const targetExam = granted?.exam || lessonExams[0] || 'MTS';
      const resolved = granted?.resolved || resolvedCandidates[0].resolved;

      if (!granted && resolvedCandidates.every((c) => c.resolved.status === 'expired')) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'SUBSCRIPTION_EXPIRED',
            error: 'Your subscription has expired. Renew to continue premium classes.',
          },
          { status: 403 }
        );
      }

      if (!granted) {
        const testBatchOnly = resolvedCandidates.find((c) => c.resolved.hasMcqAndTestAccess && !c.resolved.hasVideoAccess);
        if (testBatchOnly) {
          return NextResponse.json(
            {
              authorized: false,
              code: 'PREMIUM_VIDEO_REQUIRED',
              error: `${testBatchOnly.resolved.packageName} does not include protected Video Classes. Upgrade to the ${testBatchOnly.exam} Complete Course.`,
            },
            { status: 403 }
          );
        }

        return NextResponse.json(
          {
            authorized: false,
            code: 'SUBSCRIPTION_REQUIRED',
            error: `${targetExam} Complete Course subscription is required to watch this protected class.`,
          },
          { status: 403 }
        );
      }

      // Atomic server-side 2-device active session limit (prevents concurrent race-condition bypasses)
      if (deviceId) {
        const cleanDevId = deviceId.slice(0, 64);
        const devicesCol = db.collection('users').doc(userId).collection('devices');
        const deviceResult = await db.runTransaction(async (tx) => {
          const existingDevicesSnap = await tx.get(devicesCol);
          const currentDoc = existingDevicesSnap.docs.find(
            (d) => d.id === cleanDevId || d.data()?.deviceId === cleanDevId
          );
          if (currentDoc && currentDoc.data()?.active === false) {
            return { allowed: false, revoked: true, activeDeviceCount: existingDevicesSnap.docs.filter((d) => d.data()?.active !== false).length };
          }
          const activeDevices = existingDevicesSnap.docs.filter((d) => d.data()?.active !== false);
          const alreadyRegistered = activeDevices.some(
            (d) => d.id === cleanDevId || d.data()?.deviceId === cleanDevId
          );

          if (!alreadyRegistered && activeDevices.length >= 2) {
            return { allowed: false, revoked: false, activeDeviceCount: activeDevices.length };
          }

          tx.set(
            devicesCol.doc(cleanDevId),
            {
              deviceId: cleanDevId,
              active: true,
              lastLessonId: lessonId || assetId,
              examCategory,
              lastActiveAt: new Date(),
            },
            { merge: true }
          );
          return {
            allowed: true,
            revoked: false,
            activeDeviceCount: alreadyRegistered ? activeDevices.length : activeDevices.length + 1,
          };
        });

        if (!deviceResult.allowed) {
          if (deviceResult.revoked) {
            return NextResponse.json(
              {
                authorized: false,
                code: 'DEVICE_REVOKED',
                error: 'This device session was revoked. Please sign in again to re-authorize.',
              },
              { status: 403 }
            );
          }
          return NextResponse.json(
            {
              authorized: false,
              code: 'DEVICE_LIMIT_EXCEEDED',
              maxDevices: 2,
              activeDeviceCount: deviceResult.activeDeviceCount,
              error: 'Active device limit (2 devices) reached. Remove an old device from Profile -> Registered Devices to continue.',
            },
            { status: 403 }
          );
        }
      }
    }

    const ttlSeconds =
      provider === 'cloudflare_r2'
        ? Number(process.env.R2_SIGNED_URL_TTL_SECONDS || 600)
        : 1800;
    const adapter = getVideoProvider(provider);
    const playback = await adapter.generateSignedPlayback({
      assetId,
      userRef: userId,
      ttlSeconds,
    });

    return NextResponse.json({
      authorized: true,
      accessTier: 'premium',
      policy: {
        maxDevices: 2,
        maxConcurrentStreams: 1,
      },
      ...playback,
    });
  } catch (error: any) {
    console.error('Playback token error:', error);
    return NextResponse.json(
      { authorized: false, error: 'Unable to authorize video playback right now.' },
      { status: 500 }
    );
  }
}
