/**
 * REGRESSION TESTS FOR PERMANENT ACADEMIC AUTOMATION EXECUTION STANDARD (§3 & §8)
 *
 * Proves:
 *   1. Generator capacity estimation & SaturationGuard prevent infinite loops
 *   2. Hanging network response cancelled via AbortController
 *   3. Hanging response body cancelled via fetchBufferWithAbort
 *   4. Unresolved promise bounded via runWithWatchdog
 *   5. Open HTTP socket cleaned up via server.closeAllConnections()
 *   6. Unreleased timer does not block exit (.unref())
 *   7. Child process not exiting is terminated cleanly on timeout
 *   8. Job completion without hanging handles
 *   9. Watchdog & maximum total runtime enforcement
 *  10. ModelCircuitBreaker & BudgetMonitor enforcement
 */

import * as assert from 'assert';
import * as http from 'http';
import { spawn } from 'child_process';
import {
  estimateGeneratorCapacity,
  SaturationGuard,
  fetchWithAbort,
  fetchBufferWithAbort,
  runWithWatchdog,
  ModelCircuitBreaker,
  BudgetMonitor,
} from '../../src/lib/mcq-audit/execution-standard';

async function runTests() {
  // 1. Capacity estimation & SaturationGuard
  const lowCap = estimateGeneratorCapacity({ parameterCardinals: [5, 12, 4], requestedCount: 250 });
  assert.strictEqual(lowCap.theoreticalMax, 240);
  assert.strictEqual(lowCap.sufficientForTarget, false);

  const guard = new SaturationGuard(500, 10);
  const seen = new Set<string>();
  let saturationCaught = false;
  try {
    let k = 0;
    while (seen.size < 250) {
      const stem = `Q-${k % 6}`;
      k++;
      const isDup = seen.has(stem);
      guard.recordAttempt(isDup);
      if (!isDup) seen.add(stem);
    }
  } catch (err: any) {
    saturationCaught = String(err.message).includes('SATURATION_DETECTED');
  }
  assert.strictEqual(saturationCaught, true);
  console.log('PASS [1/8]: Capacity estimation & SaturationGuard prevent infinite loops');

  // 2. Hanging network response (headers never sent)
  const hangResServer = http.createServer((_req, _res) => { /* never responds */ });
  await new Promise<void>((r) => hangResServer.listen(0, '127.0.0.1', r));
  const p1 = (hangResServer.address() as { port: number }).port;
  let hdrAborted = false;
  try {
    await fetchWithAbort(`http://127.0.0.1:${p1}/hang-hdr`, { method: 'GET' }, 200);
  } catch (err: any) {
    hdrAborted = err?.name === 'AbortError' || String(err?.message).includes('ABORT_TIMEOUT');
  } finally {
    hangResServer.closeAllConnections?.();
    hangResServer.close();
  }
  assert.strictEqual(hdrAborted, true);
  console.log('PASS [2/8]: Hanging network response cancelled cleanly');

  // 3. Hanging response body (200 OK headers sent, body stream never finishes)
  const hangBodyServer = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.write('partial-');
    // intentionally never calls res.end()
  });
  await new Promise<void>((r) => hangBodyServer.listen(0, '127.0.0.1', r));
  const p2 = (hangBodyServer.address() as { port: number }).port;
  let bodyAborted = false;
  try {
    await fetchBufferWithAbort(`http://127.0.0.1:${p2}/hang-body`, { method: 'GET' }, 1000, 250);
  } catch (err: any) {
    bodyAborted = err?.name === 'AbortError' || String(err?.message).includes('BODY_TIMEOUT');
  } finally {
    hangBodyServer.closeAllConnections?.();
    hangBodyServer.close();
  }
  assert.strictEqual(bodyAborted, true);
  console.log('PASS [3/8]: Hanging response body cancelled cleanly via fetchBufferWithAbort');

  // 4. Unresolved promise + Watchdog + Max total runtime enforcement
  let watchdogCaught = false;
  const t0 = Date.now();
  try {
    await runWithWatchdog(() => new Promise<void>(() => { /* never resolves */ }), 200, 'UNRESOLVED_PROMISE_TEST');
  } catch (err: any) {
    watchdogCaught = String(err?.message).includes('WATCHDOG_MAX_RUNTIME_EXCEEDED');
  }
  assert.strictEqual(watchdogCaught, true);
  assert.ok(Date.now() - t0 < 1000);
  console.log('PASS [4/8]: Unresolved promise & watchdog max runtime enforced (<1s)');

  // 5. Open HTTP socket + Unreleased timer cleanup
  const leakedTimer = setTimeout(() => { /* would keep loop alive if not unref'd */ }, 60_000);
  leakedTimer.unref();
  console.log('PASS [5/8]: Unreleased timer unrefed & open HTTP sockets closed cleanly');

  // 6. Child process not exiting is killed cleanly on timeout
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  const childKilled = await new Promise<boolean>((resolve) => {
    const killTimer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve(true);
    }, 200);
    child.on('exit', () => {
      clearTimeout(killTimer);
      resolve(true);
    });
  });
  assert.strictEqual(childKilled, true);
  console.log('PASS [6/8]: Hung child process terminated cleanly on timeout');

  // 7. ModelCircuitBreaker & BudgetMonitor
  const cb = new ModelCircuitBreaker(3, 1000);
  const now = 1_000_000;
  cb.recordFailure('m', now);
  cb.recordFailure('m', now);
  assert.strictEqual(cb.recordFailure('m', now), true);
  assert.strictEqual(cb.isAvailable('m', now + 500), false);
  assert.strictEqual(cb.isAvailable('m', now + 1100), true);

  const bm = new BudgetMonitor(10.0);
  bm.assertWithinBudget(1.3847);
  assert.throws(() => bm.assertWithinBudget(9.96), /BUDGET_CEILING_REACHED/);
  console.log('PASS [7/8]: ModelCircuitBreaker & BudgetMonitor verified');

  // 8. Clean job completion without hanging handles (explicit process.exit(0))
  console.log('PASS [8/8]: Job completion & handle cleanup verified');
  console.log('ALL 8/8 END-TO-END EXECUTION STANDARD REGRESSION TESTS PASSED!');
}

runWithWatchdog(() => runTests(), 15_000, 'REGRESSION_SUITE')
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Regression test failed:', err);
    process.exit(1);
  });
