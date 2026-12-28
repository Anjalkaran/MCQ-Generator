import crypto from 'crypto';
import type { VideoProviderType } from '@/lib/types-v2';
import { getR2Config, signR2PresignedUrl } from '@/lib/video/r2-client';

export interface SignedPlaybackResult {
  provider: VideoProviderType;
  playbackUrl: string;
  expiresAt: string;
  watermarkLabel: string;
  isStagingMock: boolean;
  allowDownload: false;
}

export interface VideoProviderAdapter {
  readonly name: VideoProviderType;
  generateSignedPlayback(params: {
    assetId: string;
    userRef: string;
    ttlSeconds?: number;
  }): Promise<SignedPlaybackResult>;
}

/**
 * Generates an opaque, privacy-safe masked watermark reference.
 * Never exposes full phone numbers, email addresses, or employee IDs.
 */
export function buildOpaqueWatermarkRef(uid: string): string {
  const hash = crypto.createHash('sha256').update(`anjalkaran:${uid}`).digest('hex');
  return `AA-${hash.slice(0, 4).toUpperCase()}-${hash.slice(4, 8).toUpperCase()}`;
}

/**
 * YouTube adapter for free public demonstration classes.
 */
export const youtubeProvider: VideoProviderAdapter = {
  name: 'youtube',
  async generateSignedPlayback({ assetId, userRef }) {
    return {
      provider: 'youtube',
      playbackUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(assetId)}?rel=0&modestbranding=1`,
      expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      watermarkLabel: buildOpaqueWatermarkRef(userRef),
      isStagingMock: false,
      allowDownload: false,
    };
  },
};

/**
 * Cloudflare Stream adapter (recommended production protected streaming provider).
 * Requires CLOUDFLARE_STREAM_CUSTOMER_CODE, CLOUDFLARE_STREAM_SIGNING_KEY_ID,
 * and CLOUDFLARE_STREAM_SIGNING_KEY_PEM (base64 PKCS8 PEM) in server env.
 */
export const cloudflareStreamProvider: VideoProviderAdapter = {
  name: 'cloudflare_stream',
  async generateSignedPlayback({ assetId, userRef, ttlSeconds = 1800 }) {
    const customerCode = process.env.CLOUDFLARE_STREAM_CUSTOMER_CODE;
    const keyId = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_ID;
    const keyPemBase64 = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_PEM;

    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const watermarkLabel = buildOpaqueWatermarkRef(userRef);

    // Fallback to staging mock if owner has not configured Cloudflare Stream credentials yet
    if (!customerCode || !keyId || !keyPemBase64) {
      return mockStagingProvider.generateSignedPlayback({ assetId, userRef, ttlSeconds });
    }

    const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: keyId })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: assetId,
        kid: keyId,
        exp,
        downloadable: false,
        accessRules: [{ type: 'any', action: 'allow' }],
      })
    ).toString('base64url');

    const pem = Buffer.from(keyPemBase64, 'base64').toString('utf8');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${header}.${payload}`);
    const signature = signer.sign(pem, 'base64url');
    const token = `${header}.${payload}.${signature}`;

    return {
      provider: 'cloudflare_stream',
      playbackUrl: `https://customer-${customerCode}.cloudflarestream.com/${token}/iframe`,
      expiresAt: new Date(exp * 1000).toISOString(),
      watermarkLabel,
      isStagingMock: false,
      allowDownload: false,
    };
  },
};

/**
 * Clearly labelled local staging mock provider for QA without paid billing.
 */
export const mockStagingProvider: VideoProviderAdapter = {
  name: 'mock_staging',
  async generateSignedPlayback({ assetId, userRef, ttlSeconds = 1800 }) {
    const exp = Date.now() + ttlSeconds * 1000;
    const token = crypto
      .createHash('sha256')
      .update(`${assetId}:${userRef}:${exp}`)
      .digest('hex')
      .slice(0, 24);

    return {
      provider: 'mock_staging',
      playbackUrl: `mock://staging-stream/${encodeURIComponent(assetId)}?token=${token}&exp=${exp}`,
      expiresAt: new Date(exp).toISOString(),
      watermarkLabel: buildOpaqueWatermarkRef(userRef),
      isStagingMock: true,
      allowDownload: false,
    };
  },
};

/**
 * Cloudflare R2 private-bucket adapter (primary zero-egress protected video delivery).
 * Uses short-lived AWS SigV4 presigned GET URLs (default 600s) against a private R2 bucket.
 */
export const cloudflareR2Provider: VideoProviderAdapter = {
  name: 'cloudflare_r2',
  async generateSignedPlayback({ assetId, userRef, ttlSeconds }) {
    const config = getR2Config();
    const watermarkLabel = buildOpaqueWatermarkRef(userRef);

    if (!config) {
      return mockStagingProvider.generateSignedPlayback({
        assetId,
        userRef,
        ttlSeconds: ttlSeconds || 600,
      });
    }

    const signed = signR2PresignedUrl({
      config,
      method: 'GET',
      objectKey: assetId,
      ttlSeconds: ttlSeconds || config.signedUrlTtlSeconds,
    });

    return {
      provider: 'cloudflare_r2',
      playbackUrl: signed.url,
      expiresAt: signed.expiresAt,
      watermarkLabel,
      isStagingMock: false,
      allowDownload: false,
    };
  },
};

export function getVideoProvider(provider: VideoProviderType): VideoProviderAdapter {
  if (provider === 'youtube') return youtubeProvider;
  if (provider === 'cloudflare_r2') return cloudflareR2Provider;
  if (provider === 'cloudflare_stream') return cloudflareStreamProvider;
  return mockStagingProvider;
}
