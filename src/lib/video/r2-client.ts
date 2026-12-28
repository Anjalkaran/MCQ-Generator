import crypto from 'crypto';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  endpoint: string; // Account-level S3 endpoint ONLY (e.g. https://<account_id>.r2.cloudflarestorage.com)
  signedUrlTtlSeconds: number;
}

export interface R2StorageWarningStatus {
  totalBytes: number;
  totalGB: number;
  totalDecimalGB: number;
  totalBinaryGiB: number;
  warningLevel: 'OK' | 'WARN_7GB' | 'WARN_9GB' | 'CRITICAL_10GB';
  message: string;
  disclaimer: string;
}

const DECIMAL_GB = 1_000_000_000;
const BINARY_GIB = 1024 * 1024 * 1024;

export function evaluateR2StorageWarnings(totalBytes: number): R2StorageWarningStatus {
  const totalDecimalGB = Number((totalBytes / DECIMAL_GB).toFixed(4));
  const totalBinaryGiB = Number((totalBytes / BINARY_GIB).toFixed(4));
  const totalGB = Number((totalBytes / DECIMAL_GB).toFixed(3));
  let warningLevel: R2StorageWarningStatus['warningLevel'] = 'OK';
  let message = `Staging R2 storage usage (${totalDecimalGB} GB decimal / ${totalBinaryGiB} GiB binary) is well within the 10 GB Standard Storage free allowance.`;

  if (totalBytes >= 10 * DECIMAL_GB) {
    warningLevel = 'CRITICAL_10GB';
    message = `CRITICAL: R2 storage (${totalDecimalGB} GB decimal / ${totalBinaryGiB} GiB binary) reached/exceeded 10 GB free tier threshold. Additional Standard Storage incurs $0.015/GB-month.`;
  } else if (totalBytes >= 9 * DECIMAL_GB) {
    warningLevel = 'WARN_9GB';
    message = `WARNING: R2 storage (${totalDecimalGB} GB decimal / ${totalBinaryGiB} GiB binary) exceeded 9 GB (90% of 10 GB free allowance). Review unused staging objects.`;
  } else if (totalBytes >= 7 * DECIMAL_GB) {
    warningLevel = 'WARN_7GB';
    message = `NOTICE: R2 storage (${totalDecimalGB} GB decimal / ${totalBinaryGiB} GiB binary) exceeded 7 GB (70% of 10 GB free allowance).`;
  }

  return {
    totalBytes,
    totalGB,
    totalDecimalGB,
    totalBinaryGiB,
    warningLevel,
    message,
    disclaimer:
      'Application-level storage warnings provide operational visibility only and do NOT constitute a hard billing cap or guaranteed spending limit.',
  };
}

/**
 * Validates that R2_ENDPOINT is an account-level S3 endpoint without the bucket name appended.
 */
export function validateR2Endpoint(rawEndpoint: string, bucketName: string): string {
  const trimmed = rawEndpoint.trim().replace(/\/+$/, '');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:') {
    throw new Error('R2_ENDPOINT must use https://');
  }
  if (parsed.pathname && parsed.pathname !== '/' && parsed.pathname.toLowerCase().includes(bucketName.toLowerCase())) {
    throw new Error(
      `R2_ENDPOINT must be the account-level S3 endpoint (https://<ACCOUNT_ID>.r2.cloudflarestorage.com) WITHOUT "/${bucketName}" appended.`
    );
  }
  return `${parsed.protocol}//${parsed.host}`;
}

export function getR2Config(): R2Config | null {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || 'anjalkaran-videos-staging').trim();
  const rawEndpoint =
    (process.env.R2_ENDPOINT || '').trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !rawEndpoint) {
    return null;
  }

  const endpoint = validateR2Endpoint(rawEndpoint, bucketName);
  const rawTtl = Number(process.env.R2_SIGNED_URL_TTL_SECONDS || 600);
  const signedUrlTtlSeconds = Number.isFinite(rawTtl) ? Math.min(Math.max(Math.round(rawTtl), 60), 3600) : 600;

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    endpoint,
    signedUrlTtlSeconds,
  };
}

export function isR2Configured(): boolean {
  try {
    return getR2Config() !== null;
  } catch {
    return false;
  }
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function getSigningKey(secretAccessKey: string, dateStamp: string, region = 'auto', service = 's3'): Buffer {
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodePath(key: string): string {
  return key
    .split('/')
    .filter((seg) => seg.length > 0)
    .map(encodeRfc3986)
    .join('/');
}

/**
 * Generates an AWS Signature Version 4 presigned URL for Cloudflare R2 (GET or PUT).
 * Never logs or exposes secret keys.
 */
export function signR2PresignedUrl(params: {
  config: R2Config;
  method: 'GET' | 'PUT' | 'HEAD';
  objectKey: string;
  ttlSeconds?: number;
}): { url: string; expiresAt: string; ttlSeconds: number } {
  const { config, method, objectKey } = params;
  const ttlSeconds = Math.min(Math.max(Math.round(params.ttlSeconds || config.signedUrlTtlSeconds), 60), 3600);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const parsed = new URL(config.endpoint);
  const host = parsed.host;
  const canonicalUri = `/${encodeRfc3986(config.bucketName)}/${encodePath(objectKey)}`;

  const queryParams: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${config.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(ttlSeconds),
    'X-Amz-SignedHeaders': 'host',
  };

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(config.secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const url = `${config.endpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

  return { url, expiresAt, ttlSeconds };
}

/**
 * Performs a server-side AWS SigV4 authenticated S3 API request against Cloudflare R2.
 */
export async function signedR2Request(params: {
  config: R2Config;
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  objectKey?: string;
  query?: Record<string, string>;
  body?: Buffer | string;
  contentType?: string;
}): Promise<Response> {
  const { config, method, objectKey = '', query = {}, body, contentType } = params;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const parsed = new URL(config.endpoint);
  const host = parsed.host;
  const encodedKey = encodePath(objectKey);
  const canonicalUri = encodedKey
    ? `/${encodeRfc3986(config.bucketName)}/${encodedKey}`
    : `/${encodeRfc3986(config.bucketName)}`;

  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k])}`)
    .join('&');

  const payloadBuf = body === undefined ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
  const payloadHash = sha256Hex(payloadBuf);

  const headersToSign: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headersToSign['content-type'] = contentType;

  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(config.secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) fetchHeaders['Content-Type'] = contentType;

  const fullUrl = `${config.endpoint}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;
  return fetch(fullUrl, {
    method,
    headers: fetchHeaders,
    body: method === 'PUT' ? payloadBuf : undefined,
  });
}
