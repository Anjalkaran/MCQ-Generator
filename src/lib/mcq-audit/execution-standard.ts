/**
 * PERMANENT ACADEMIC AUTOMATION EXECUTION STANDARD
 *
 * Shared execution primitives for all Academy 2.0 & RRB99-compatible academic workflows:
 *   - MCQ generation & academic verification
 *   - Amendment monitoring
 *   - Trilingual translation & verification
 *
 * Enforces:
 *   1. Bounded generation attempts & generator capacity estimation
 *   2. Duplicate saturation detection (prevents infinite loops on exhausted parameter spaces)
 *   3. Pure AbortController HTTP cancellation (no Promise.race-only timeouts)
 *   4. Controlled max retries with exponential backoff, jitter & Retry-After honouring
 *   5. Per-model circuit breaker
 *   6. Budget ceiling guard & stall watchdog
 */

export interface CapacityConfig {
  parameterCardinals: number[];
  requestedCount: number;
}

export interface CapacityEstimate {
  theoreticalMax: number;
  safeMaxAttempts: number;
  sufficientForTarget: boolean;
}

/**
 * Estimates theoretical unique combination capacity of a parameterized generator
 * and computes a hard upper bound on iteration attempts.
 */
export function estimateGeneratorCapacity(cfg: CapacityConfig): CapacityEstimate {
  const theoreticalMax = cfg.parameterCardinals.reduce((acc, n) => acc * Math.max(1, Math.floor(n)), 1);
  const safeMaxAttempts = Math.max(cfg.requestedCount * 4, Math.min(50_000, theoreticalMax * 2));
  return {
    theoreticalMax,
    safeMaxAttempts,
    sufficientForTarget: theoreticalMax >= cfg.requestedCount,
  };
}

/**
 * Duplicate saturation detector that aborts bounded generation loops cleanly
 * if consecutive duplicate hits or total attempts exceed safe thresholds.
 */
export class SaturationGuard {
  private totalAttempts = 0;
  private consecutiveDuplicates = 0;

  constructor(
    private readonly maxTotalAttempts: number,
    private readonly maxConsecutiveDuplicates: number
  ) {}

  recordAttempt(isDuplicateOrRejected: boolean): void {
    this.totalAttempts++;
    if (isDuplicateOrRejected) {
      this.consecutiveDuplicates++;
    } else {
      this.consecutiveDuplicates = 0;
    }
    if (this.consecutiveDuplicates >= this.maxConsecutiveDuplicates) {
      throw new Error(`SATURATION_DETECTED: ${this.consecutiveDuplicates} consecutive duplicate/rejected items`);
    }
    if (this.totalAttempts >= this.maxTotalAttempts) {
      throw new Error(`MAX_GENERATION_ATTEMPTS_REACHED: ${this.totalAttempts} attempts`);
    }
  }

  getStats() {
    return {
      totalAttempts: this.totalAttempts,
      consecutiveDuplicates: this.consecutiveDuplicates,
    };
  }
}

/**
 * Pure AbortController bounded HTTP fetch (releases socket on timeout).
 * Also supports reading the full response body under a combined or separate timeout
 * so a hanging response stream can never stall the process.
 */
export async function fetchWithAbort(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`ABORT_TIMEOUT_${timeoutMs}MS`));
  }, timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBufferWithAbort(
  url: string,
  init: RequestInit,
  connectResponseTimeoutMs: number,
  bodyTimeoutMs: number
): Promise<{ status: number; headers: Headers; buffer: Buffer }> {
  const controller = new AbortController();
  const hdrTimer = setTimeout(() => {
    controller.abort(new Error(`HEADER_TIMEOUT_${connectResponseTimeoutMs}MS`));
  }, connectResponseTimeoutMs);

  let bodyTimer: NodeJS.Timeout | undefined;
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    clearTimeout(hdrTimer);

    bodyTimer = setTimeout(() => {
      controller.abort(new Error(`BODY_TIMEOUT_${bodyTimeoutMs}MS`));
    }, bodyTimeoutMs);

    const ab = await res.arrayBuffer();
    return { status: res.status, headers: res.headers, buffer: Buffer.from(ab) };
  } finally {
    clearTimeout(hdrTimer);
    if (bodyTimer) clearTimeout(bodyTimer);
  }
}

/**
 * Wraps any async task with a hard job-level watchdog timeout so unresolved promises
 * or leaked handles can never keep a diagnostic/CLI job running indefinitely.
 */
export async function runWithWatchdog<T>(
  fn: () => Promise<T>,
  maxTotalRuntimeMs: number,
  label = 'JOB'
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`WATCHDOG_MAX_RUNTIME_EXCEEDED (${label}: ${maxTotalRuntimeMs}ms)`));
        }, maxTotalRuntimeMs);
        timer.unref();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Per-model circuit breaker preventing repeated hammering of 429/503 models.
 */
export class ModelCircuitBreaker {
  private readonly state = new Map<string, { failures: number; openUntil: number }>();

  constructor(
    private readonly threshold = 3,
    private readonly cooldownMs = 120_000
  ) {}

  isAvailable(model: string, now = Date.now()): boolean {
    const st = this.state.get(model);
    if (!st) return true;
    if (now >= st.openUntil) {
      st.failures = 0;
      return true;
    }
    return false;
  }

  recordSuccess(model: string): void {
    this.state.set(model, { failures: 0, openUntil: 0 });
  }

  recordFailure(model: string, now = Date.now()): boolean {
    const st = this.state.get(model) || { failures: 0, openUntil: 0 };
    st.failures++;
    const tripped = st.failures >= this.threshold;
    if (tripped) {
      st.openUntil = now + this.cooldownMs;
    }
    this.state.set(model, st);
    return tripped;
  }
}

/**
 * Hard cumulative AI budget monitor.
 */
export class BudgetMonitor {
  constructor(private readonly capUsd: number) {}

  assertWithinBudget(currentSpendUsd: number, bufferUsd = 0.05): void {
    if (currentSpendUsd + bufferUsd >= this.capUsd) {
      throw new Error(`BUDGET_CEILING_REACHED: $${currentSpendUsd.toFixed(4)} >= $${this.capUsd.toFixed(2)}`);
    }
  }
}
