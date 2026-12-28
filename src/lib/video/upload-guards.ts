export const MAX_AGGREGATE_R2_BYTES = Number(
  process.env.R2_MAX_BUCKET_BYTES || 10 * 1000 * 1000 * 1000 // 10 GB decimal free-tier cap
);
export const MAX_CONCURRENT_ADMIN_UPLOADS = 5;
export const UPLOAD_RESERVATION_TTL_MS = 15 * 60 * 1000;

interface ActiveUploadReservation {
  objectKey: string;
  adminUid: string;
  bytes: number;
  expiresAtMs: number;
}

const activeReservations = new Map<string, ActiveUploadReservation>();

export function pruneExpiredUploadReservations(nowMs = Date.now()) {
  for (const [key, res] of activeReservations.entries()) {
    if (res.expiresAtMs <= nowMs) {
      activeReservations.delete(key);
    }
  }
}

export function clearUploadReservationsForTests() {
  activeReservations.clear();
}

export function evaluateAggregateStorageAndConcurrency(params: {
  adminUid: string;
  objectKey: string;
  currentBucketBytes: number;
  fileSizeBytes: number;
  maxBucketBytes?: number;
  maxConcurrentPerAdmin?: number;
  nowMs?: number;
}):
  | { ok: true; reservedBytes: number; projectedTotalBytes: number }
  | { ok: false; status: 403 | 429; code: string; error: string } {
  const nowMs = params.nowMs ?? Date.now();
  const maxBucketBytes = params.maxBucketBytes ?? MAX_AGGREGATE_R2_BYTES;
  const maxConcurrent = params.maxConcurrentPerAdmin ?? MAX_CONCURRENT_ADMIN_UPLOADS;

  pruneExpiredUploadReservations(nowMs);

  let adminActiveCount = 0;
  let totalReservedBytes = 0;
  for (const res of activeReservations.values()) {
    if (res.adminUid === params.adminUid) adminActiveCount += 1;
    totalReservedBytes += res.bytes;
  }

  if (adminActiveCount >= maxConcurrent) {
    return {
      ok: false,
      status: 429,
      code: 'UPLOAD_CONCURRENCY_LIMIT',
      error: `Too many concurrent uploads in progress (max ${maxConcurrent} active per administrator).`,
    };
  }

  const incomingBytes = Math.max(0, Number(params.fileSizeBytes || 0));
  const projectedTotalBytes = params.currentBucketBytes + totalReservedBytes + incomingBytes;
  if (projectedTotalBytes > maxBucketBytes) {
    return {
      ok: false,
      status: 403,
      code: 'AGGREGATE_STORAGE_LIMIT_EXCEEDED',
      error: `Upload would exceed the configured ${(maxBucketBytes / 1_000_000_000).toFixed(2)} GB aggregate R2 storage ceiling.`,
    };
  }

  activeReservations.set(params.objectKey, {
    objectKey: params.objectKey,
    adminUid: params.adminUid,
    bytes: incomingBytes,
    expiresAtMs: nowMs + UPLOAD_RESERVATION_TTL_MS,
  });

  return {
    ok: true,
    reservedBytes: totalReservedBytes + incomingBytes,
    projectedTotalBytes,
  };
}

/**
 * Distributed concurrent upload & aggregate storage guard backed by Firestore transactions.
 * Coordinates across all Cloud Run / App Hosting instances using `uploadReservations/{bucketName}`.
 */
export async function reserveUploadSlotDistributed(params: {
  db: any;
  bucketName: string;
  adminUid: string;
  objectKey: string;
  currentBucketBytes: number;
  fileSizeBytes: number;
  maxBucketBytes?: number;
  maxConcurrentPerAdmin?: number;
  nowMs?: number;
}): Promise<
  | { ok: true; reservedBytes: number; projectedTotalBytes: number }
  | { ok: false; status: 403 | 429; code: string; error: string }
> {
  const nowMs = params.nowMs ?? Date.now();
  const maxBucketBytes = params.maxBucketBytes ?? MAX_AGGREGATE_R2_BYTES;
  const maxConcurrent = params.maxConcurrentPerAdmin ?? MAX_CONCURRENT_ADMIN_UPLOADS;
  const incomingBytes = Math.max(0, Number(params.fileSizeBytes || 0));
  const docRef = params.db.collection('uploadReservations').doc(params.bucketName);

  return await params.db.runTransaction(async (tx: any) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() || {} : {};
    const rawItems: Array<{ objectKey: string; adminUid: string; bytes: number; expiresAtMs: number }> =
      Array.isArray(data.items) ? data.items : [];

    const active = rawItems.filter((item) => item && Number(item.expiresAtMs) > nowMs);
    const adminActiveCount = active.filter((item) => item.adminUid === params.adminUid).length;
    const totalReservedBytes = active.reduce((sum, item) => sum + Math.max(0, Number(item.bytes || 0)), 0);

    if (adminActiveCount >= maxConcurrent) {
      return {
        ok: false as const,
        status: 429 as const,
        code: 'UPLOAD_CONCURRENCY_LIMIT',
        error: `Too many concurrent uploads in progress (max ${maxConcurrent} active per administrator).`,
      };
    }

    const projectedTotalBytes = params.currentBucketBytes + totalReservedBytes + incomingBytes;
    if (projectedTotalBytes > maxBucketBytes) {
      return {
        ok: false as const,
        status: 403 as const,
        code: 'AGGREGATE_STORAGE_LIMIT_EXCEEDED',
        error: `Upload would exceed the configured ${(maxBucketBytes / 1_000_000_000).toFixed(2)} GB aggregate R2 storage ceiling.`,
      };
    }

    const nextItems = [
      ...active,
      {
        objectKey: params.objectKey,
        adminUid: params.adminUid,
        bytes: incomingBytes,
        expiresAtMs: nowMs + UPLOAD_RESERVATION_TTL_MS,
      },
    ];
    tx.set(docRef, { items: nextItems, updatedAt: new Date(nowMs).toISOString() }, { merge: true });

    return {
      ok: true as const,
      reservedBytes: totalReservedBytes + incomingBytes,
      projectedTotalBytes,
    };
  });
}
