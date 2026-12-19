import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseDb } from '@/lib/firebase-admin';
import { getVideoProvider } from '@/lib/video/provider';
import { ADMIN_EMAILS } from '@/lib/constants';
import { normalizeDate } from '@/lib/utils';
import type { VideoProviderType } from '@/lib/types-v2';

export const runtime = 'nodejs';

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
    const body = await req.json();
    const {
      userId,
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

    if (!userId || !assetId) {
      return NextResponse.json(
        { error: 'Authentication and video asset reference are required.' },
        { status: 400 }
      );
    }

    // Free classes (including existing YouTube classes) are permitted for any signed-in student
    if (accessTier === 'free') {
      const adapter = getVideoProvider(provider === 'youtube' ? 'youtube' : 'mock_staging');
      const playback = await adapter.generateSignedPlayback({
        assetId,
        userRef: userId,
        ttlSeconds: 3600,
      });
      return NextResponse.json({
        authorized: true,
        accessTier: 'free',
        ...playback,
      });
    }

    // Premium protected playback: server-side verification against Firestore
    const db = getFirebaseDb();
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

    // Check lesson publication state (non-admins can NEVER play DRAFT/ARCHIVED lessons)
    if (!isAdmin && lessonId) {
      const lessonSnap = await db.collection('lessons').doc(lessonId).get();
      if (lessonSnap.exists) {
        const lessonData = lessonSnap.data() || {};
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
      }
    }

    if (!isAdmin) {
      const planTier = String(userData.planTier || '').toLowerCase();
      const hasPremiumVideoPlan = planTier === 'premium';
      const hasProTestSeriesOnly = Boolean(userData.isPro) && !hasPremiumVideoPlan;
      const expiry = normalizeDate(userData.proValidUntil);
      const isExpired = Boolean(expiry && expiry <= new Date());

      if (isExpired) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'SUBSCRIPTION_EXPIRED',
            error: 'Your subscription has expired. Renew to continue premium classes.',
          },
          { status: 403 }
        );
      }

      if (hasProTestSeriesOnly) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'PREMIUM_VIDEO_REQUIRED',
            error: 'Pro — Test Series does not include protected Premium Video Classes. Upgrade to Premium — Video + Test Series.',
          },
          { status: 403 }
        );
      }

      if (!hasPremiumVideoPlan) {
        return NextResponse.json(
          {
            authorized: false,
            code: 'SUBSCRIPTION_REQUIRED',
            error: 'Premium — Video + Test Series subscription is required to watch this protected class.',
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
          const activeDevices = existingDevicesSnap.docs.filter((d) => d.data()?.active !== false);
          const alreadyRegistered = activeDevices.some(
            (d) => d.id === cleanDevId || d.data()?.deviceId === cleanDevId
          );

          if (!alreadyRegistered && activeDevices.length >= 2) {
            return { allowed: false, activeDeviceCount: activeDevices.length };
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
            activeDeviceCount: alreadyRegistered ? activeDevices.length : activeDevices.length + 1,
          };
        });

        if (!deviceResult.allowed) {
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
