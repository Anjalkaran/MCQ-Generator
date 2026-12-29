import assert from 'assert';
import {
  checkProgressWriteRateLimit,
  resolveLessonDurationSeconds,
  mergeProgressState,
} from '../src/lib/video/progress-guards';
import { resolveExamEntitlement } from '../src/lib/subscriptions/entitlements';
import { isPilotLessonAllowedForUser, DEFAULT_CUTOVER_FLAGS } from '../src/lib/cutover/pilot-gate';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS | ${name}`);
}

// 1. Duration resolution bounds
check('01_duration_bounds_and_cap', () => {
  assert.strictEqual(resolveLessonDurationSeconds({ variants: { Tamil: { durationSeconds: 900 } } }, 'Tamil'), 900);
  assert.strictEqual(resolveLessonDurationSeconds({ variants: { Tamil: { durationSeconds: 99999 } } }, 'Tamil'), 14_400);
  assert.strictEqual(resolveLessonDurationSeconds(null, 'English'), 3600);
});

// 2. Rate limiting (max 30 / 60s)
check('02_server_rate_limit_30_per_min', () => {
  const key = `test-user-${Date.now()}`;
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 30; i++) {
    assert.strictEqual(checkProgressWriteRateLimit(key, t0 + i * 100).allowed, true);
  }
  const blocked = checkProgressWriteRateLimit(key, t0 + 5000);
  assert.strictEqual(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});

// 3. Stale out-of-order client conflict protection
check('03_stale_progress_conflict_ignored', () => {
  const existing = { seconds: 320, completed: false, progressPct: 53, updatedAtMs: 2000 };
  const merged = mergeProgressState(existing, {
    seconds: 120,
    completed: false,
    progressPct: 20,
    clientUpdatedAtMs: 1500,
    nowMs: 2500,
  });
  assert.strictEqual(merged.staleIgnored, true);
  assert.strictEqual(merged.seconds, 320);
  assert.strictEqual(merged.progressPct, 53);
});

// 4. Idempotent monotonic completion (cannot un-complete or downgrade 100%)
check('04_idempotent_monotonic_completion', () => {
  const existing = { seconds: 600, completed: true, progressPct: 100, updatedAtMs: 2000 };
  const merged = mergeProgressState(existing, {
    seconds: 45,
    completed: false,
    progressPct: 8,
    clientUpdatedAtMs: 3000,
    nowMs: 3500,
  });
  assert.strictEqual(merged.staleIgnored, false);
  assert.strictEqual(merged.completed, true);
  assert.strictEqual(merged.progressPct, 100);
});

// 5. Internal pilot isolation & Legacy Pro non-escalation
check('05_pilot_isolation_and_legacy_pro_boundary', () => {
  assert.strictEqual(isPilotLessonAllowedForUser('free@example.com', true, DEFAULT_CUTOVER_FLAGS), false);
  assert.strictEqual(isPilotLessonAllowedForUser('shanmugasundaram.tsm@gmail.com', true, DEFAULT_CUTOVER_FLAGS), true);

  const legacyPro = resolveExamEntitlement({ isPro: true, planTier: 'pro', subscribedCategory: 'MTS' }, 'MTS');
  assert.strictEqual(legacyPro.hasMcqAndTestAccess, true);
  assert.strictEqual(legacyPro.hasPremiumPdfAccess, true);
  assert.strictEqual(legacyPro.hasVideoAccess, false);
});

console.log(`\nALL ${passed}/${passed} PROGRESS API SECURITY CHECKS PASSED.`);
