import assert from 'node:assert/strict';
import { validateR2Endpoint, signR2PresignedUrl, evaluateR2StorageWarnings } from '../src/lib/video/r2-client';

assert.throws(() =>
  validateR2Endpoint('https://abc123.r2.cloudflarestorage.com/anjalkaran-videos-staging', 'anjalkaran-videos-staging')
);
assert.equal(
  validateR2Endpoint('https://abc123.r2.cloudflarestorage.com/', 'anjalkaran-videos-staging'),
  'https://abc123.r2.cloudflarestorage.com'
);
const signed = signR2PresignedUrl({
  config: {
    accountId: 'abc123',
    accessKeyId: 'AKIA_TEST',
    secretAccessKey: 'SECRET_TEST',
    bucketName: 'anjalkaran-videos-staging',
    endpoint: 'https://abc123.r2.cloudflarestorage.com',
    signedUrlTtlSeconds: 600,
  },
  method: 'GET',
  objectKey: 'staging-pilot/a-ep001-ta.mp4',
});
assert.ok(
  signed.url.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256') &&
    signed.url.includes('X-Amz-Expires=600') &&
    signed.url.includes('X-Amz-Signature=')
);
const GB = 1024 * 1024 * 1024;
assert.equal(evaluateR2StorageWarnings(1 * GB).warningLevel, 'OK');
assert.equal(evaluateR2StorageWarnings(7.1 * GB).warningLevel, 'WARN_7GB');
assert.equal(evaluateR2StorageWarnings(9.2 * GB).warningLevel, 'WARN_9GB');
assert.equal(evaluateR2StorageWarnings(10.5 * GB).warningLevel, 'CRITICAL_10GB');
console.log('PASS: R2 client unit checks (endpoint guard, SigV4 presigning, 7/9/10GB warnings)');
