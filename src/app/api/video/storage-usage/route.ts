import { NextRequest, NextResponse } from 'next/server';
import { getFirebaseAuth } from '@/lib/firebase-admin';
import { ADMIN_EMAILS } from '@/lib/constants';
import { evaluateR2StorageWarnings, getR2Config, signedR2Request } from '@/lib/video/r2-client';

export const runtime = 'nodejs';

/**
 * Admin-only R2 Storage Usage & Warning Monitoring API.
 * Queries private Cloudflare R2 ListObjectsV2 and evaluates free-tier thresholds (7/9/10 GB).
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return NextResponse.json({ error: 'Administrator authentication token is required.' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = await getFirebaseAuth().verifyIdToken(idToken);
    } catch {
      return NextResponse.json({ error: 'Invalid or expired authentication token.' }, { status: 401 });
    }

    const emailLower = String(decoded?.email || '').toLowerCase();
    const isStagingAdmin = process.env.NEXT_PUBLIC_APP_ENV === 'staging' && emailLower === 'admin@anjalkaran.in';
    const isAdmin =
      decoded?.admin === true ||
      isStagingAdmin ||
      Boolean(emailLower && ADMIN_EMAILS.includes(emailLower));
    if (!isAdmin) {
      return NextResponse.json({ error: 'Forbidden: Administrator permissions required.' }, { status: 403 });
    }

    const r2Config = getR2Config();
    if (!r2Config) {
      return NextResponse.json({
        configured: false,
        bucketName: null,
        objectCount: 0,
        videoCount: 0,
        thumbnailCount: 0,
        subtitleCount: 0,
        ...evaluateR2StorageWarnings(0),
      });
    }

    let totalBytes = 0;
    let objectCount = 0;
    let videoCount = 0;
    let thumbnailCount = 0;
    let subtitleCount = 0;
    let continuationToken = '';

    for (let page = 0; page < 5; page++) {
      const query: Record<string, string> = { 'list-type': '2', 'max-keys': '1000' };
      if (continuationToken) query['continuation-token'] = continuationToken;

      const res = await signedR2Request({ config: r2Config, method: 'GET', query });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to query R2 storage usage (HTTP ${res.status}).` },
          { status: 502 }
        );
      }

      const xml = await res.text();
      const contentsMatches = xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g);
      for (const match of contentsMatches) {
        const block = match[1] || '';
        const key = (block.match(/<Key>([\s\S]*?)<\/Key>/)?.[1] || '').toLowerCase();
        const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] || 0);
        totalBytes += size;
        objectCount += 1;
        if (key.endsWith('.mp4') || key.endsWith('.webm') || key.endsWith('.mov')) videoCount += 1;
        else if (key.includes('/thumbnails/') || /\.(png|jpe?g|webp)$/.test(key)) thumbnailCount += 1;
        else if (key.includes('/subtitles/') || key.endsWith('.vtt') || key.endsWith('.srt')) subtitleCount += 1;
      }

      const isTruncated = /<IsTruncated>true<\/IsTruncated>/i.test(xml);
      const nextToken = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] || '';
      if (!isTruncated || !nextToken) break;
      continuationToken = nextToken;
    }

    return NextResponse.json({
      configured: true,
      bucketName: r2Config.bucketName,
      objectCount,
      videoCount,
      thumbnailCount,
      subtitleCount,
      ...evaluateR2StorageWarnings(totalBytes),
    });
  } catch (error: any) {
    console.error('Admin R2 storage-usage error:', error);
    return NextResponse.json({ error: 'Unable to fetch R2 storage usage.' }, { status: 500 });
  }
}
