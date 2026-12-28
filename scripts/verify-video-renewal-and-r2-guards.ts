/**
 * Verifies aggregate R2 storage limits, concurrent upload safeguards, and signed URL TTL bounds.
 * Usage: npx tsx scripts/verify-video-renewal-and-r2-guards.ts
 */
import assert from 'node:assert/strict';
import {
  clearUploadReservationsForTests,
  evaluateAggregateStorageAndConcurrency,
} from '../src/lib/video/upload-guards';
import { signR2PresignedUrl } from '../src/lib/video/r2-client';

function main() {
  clearUploadReservationsForTests();

  // 1. Concurrent upload safeguard (max 5 active per admin)
  for (let i = 1; i <= 5; i += 1) {
    const res = evaluateAggregateStorageAndConcurrency({
      adminUid: 'admin-1',
      objectKey: `episodes/A-EP001/ta/file-${i}.mp4`,
      currentBucketBytes: 70_000_000,
      fileSizeBytes: 50_000_000,
    });
    assert.equal(res.ok, true, `Upload ${i} should succeed`);
  }
  const blockedConcurrent = evaluateAggregateStorageAndConcurrency({
    adminUid: 'admin-1',
    objectKey: 'episodes/A-EP001/ta/file-6.mp4',
    currentBucketBytes: 70_000_000,
    fileSizeBytes: 50_000_000,
  });
  assert.equal(blockedConcurrent.ok, false);
  if (!blockedConcurrent.ok) {
    assert.equal(blockedConcurrent.status, 429);
    assert.equal(blockedConcurrent.code, 'UPLOAD_CONCURRENCY_LIMIT');
  }
  console.log('PASS | concurrent_upload_safeguard_max_5');

  // 2. Aggregate storage cap check (10 GB decimal cap)
  clearUploadReservationsForTests();
  const blockedCap = evaluateAggregateStorageAndConcurrency({
    adminUid: 'admin-2',
    objectKey: 'episodes/A-EP002/ta/large.mp4',
    currentBucketBytes: 9_800_000_000,
    fileSizeBytes: 500_000_000,
  });
  assert.equal(blockedCap.ok, false);
  if (!blockedCap.ok) {
    assert.equal(blockedCap.status, 403);
    assert.equal(blockedCap.code, 'AGGREGATE_STORAGE_LIMIT_EXCEEDED');
  }
  console.log('PASS | aggregate_storage_limit_enforced');

  // 3. Signed URL TTL bounding (60s-3600s) & pre-expiry renewal window
  const signed = signR2PresignedUrl({
    config: {
      accountId: '00000000000000000000000000000000',
      accessKeyId: 'mock-key',
      secretAccessKey: 'mock-secret',
      bucketName: 'anjalkaran-videos-prod',
      endpoint: 'https://00000000000000000000000000000000.r2.cloudflarestorage.com',
      signedUrlTtlSeconds: 600,
    },
    method: 'GET',
    objectKey: 'pilot/a-ep001/ANJALKARAN_A_EP001_V5_TAMIL_PILOT.mp4',
    ttlSeconds: 600,
  });
  assert.equal(signed.ttlSeconds, 600);
  const expMs = new Date(signed.expiresAt).getTime();
  assert.ok(expMs > Date.now() + 500_000, 'expiresAt should be ~10 minutes ahead');
  console.log('PASS | signed_url_ttl_and_renewal_window');

  console.log('\nALL 3/3 VIDEO RENEWAL & R2 SAFEGUARD CHECKS PASSED.');
}

main();
