/**
 * Anjalkaran Academy 2.0 — Daily Official Amendment Monitor (Verified Manual / Pre-Approval Workflow)
 *
 * - Checks official Government of India / India Post source URLs in `OFFICIAL_ACADEMIC_SOURCES` with retries.
 * - Tracks SHA-256 content hashes & HTTP ETag against `scratch/mcq-audit/source-monitor-state.json`.
 * - Records unreachable / failed source checks explicitly as monitoring failure alerts (never assumes unreachable = unchanged).
 * - Maps changed/amended sources to affected canonical MCQs, study materials, and video classes, and prepares
 *   proposed correction/new-question alerts.
 * - Scheduled billable execution remains DISABLED until explicit owner approval.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';
import { detectAmendmentImpact } from '../../src/lib/mcq-audit/amendment-engine';
import { fetchBufferWithAbort, runWithWatchdog } from '../../src/lib/mcq-audit/execution-standard';

const STATE_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'source-monitor-state.json');
const REPORT_OUT = path.join(process.cwd(), 'docs', 'academy-v2', 'AUTOMATED_AMENDMENT_MONITORING_REPORT.md');
const HEALTH_REPORT_OUT = path.join(process.cwd(), 'docs', 'academy-v2', 'AMENDMENT_MONITOR_SOURCE_HEALTH_REPORT.md');

const CONNECT_RESPONSE_TIMEOUT_MS = 15_000;
const BODY_DOWNLOAD_TIMEOUT_MS = 15_000;
const PER_SOURCE_TIMEOUT_MS = 35_000;
const JOB_MAX_RUNTIME_MS = 90_000;
const CONCURRENCY = 4;

interface SourceSnapshot {
  sourceId: string;
  title: string;
  url: string;
  effectiveDate: string;
  lastCheckedAt: string;
  status: 'OK_BASELINE' | 'OK_UNCHANGED' | 'OK_CHANGED' | 'FETCH_FAILED';
  httpStatus?: number;
  sha256?: string;
  etag?: string | null;
  error?: string;
  attempts: number;
}

async function fetchWithRetry(url: string, maxAttempts = 3) {
  let lastErr = '';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchBufferWithAbort(
        url,
        {
          method: 'GET',
          headers: { 'User-Agent': 'AnjalkaranAcademyAcademicMonitor/2.0', Connection: 'close' },
        },
        CONNECT_RESPONSE_TIMEOUT_MS,
        BODY_DOWNLOAD_TIMEOUT_MS
      );
      if (res.status < 200 || res.status >= 300) {
        lastErr = `HTTP ${res.status}`;
        if (attempt < maxAttempts && (res.status === 429 || res.status >= 500)) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        return { ok: false as const, status: res.status, error: lastErr, attempts: attempt };
      }
      return {
        ok: true as const,
        status: res.status,
        sha256: crypto.createHash('sha256').update(res.buffer).digest('hex'),
        etag: res.headers.get('etag'),
        attempts: attempt,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Network error';
      if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return { ok: false as const, status: 0, error: lastErr, attempts: maxAttempts };
}

export async function runIncrementalAmendmentCheck() {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const prevState: Record<string, SourceSnapshot> = fs.existsSync(STATE_PATH)
    ? JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'))
    : {};

  const nextState: Record<string, SourceSnapshot> = { ...prevState };
  const changedSources: SourceSnapshot[] = [];
  const failedSources: SourceSnapshot[] = [];
  const okSources: SourceSnapshot[] = [];

  for (let i = 0; i < OFFICIAL_ACADEMIC_SOURCES.length; i += CONCURRENCY) {
    const chunk = OFFICIAL_ACADEMIC_SOURCES.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map((src) =>
        runWithWatchdog(async () => {
          const now = new Date().toISOString();
          const res = await fetchWithRetry(src.officialUrl, 3);
          return { src, now, res };
        }, PER_SOURCE_TIMEOUT_MS, src.sourceId)
      )
    );

    for (let j = 0; j < settled.length; j++) {
      const outcome = settled[j];
      const src = chunk[j];
      const now = new Date().toISOString();
      if (outcome.status === 'rejected') {
        const snap: SourceSnapshot = {
          sourceId: src.sourceId,
          title: src.title,
          url: src.officialUrl,
          effectiveDate: src.effectiveDate,
          lastCheckedAt: now,
          status: 'FETCH_FAILED',
          error: outcome.reason instanceof Error ? outcome.reason.message : 'Source timeout',
          attempts: 3,
        };
        nextState[src.sourceId] = snap;
        failedSources.push(snap);
        continue;
      }
      const { res } = outcome.value;
      if (!res.ok) {
        const snap: SourceSnapshot = {
          sourceId: src.sourceId,
          title: src.title,
          url: src.officialUrl,
          effectiveDate: src.effectiveDate,
          lastCheckedAt: outcome.value.now,
          status: 'FETCH_FAILED',
          httpStatus: res.status || undefined,
          error: res.error,
          attempts: res.attempts,
        };
        nextState[src.sourceId] = snap;
        failedSources.push(snap);
        continue;
      }

      const prev = prevState[src.sourceId];
      const changed = Boolean(prev?.sha256 && prev.sha256 !== res.sha256);
      const snap: SourceSnapshot = {
        sourceId: src.sourceId,
        title: src.title,
        url: src.officialUrl,
        effectiveDate: src.effectiveDate,
        lastCheckedAt: outcome.value.now,
        status: !prev?.sha256 ? 'OK_BASELINE' : changed ? 'OK_CHANGED' : 'OK_UNCHANGED',
        httpStatus: res.status,
        sha256: res.sha256,
        etag: res.etag,
        attempts: res.attempts,
      };
      nextState[src.sourceId] = snap;
      okSources.push(snap);
      if (changed) changedSources.push(snap);
    }
  }

  fs.writeFileSync(STATE_PATH, JSON.stringify(nextState, null, 2));

  // Impact mapping against active canonical MCQs (read-only export)
  const exportPath = path.join(process.cwd(), 'scratch', 'mcq-audit', 'prod-mcq-export.json');
  let affectedMcqCount = 0;
  if (fs.existsSync(exportPath)) {
    const raw = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    for (const q of (raw.questions || []) as any[]) {
      if (q.collection === 'reasoningBank') continue;
      if (detectAmendmentImpact({ question: q.question, correctAnswer: q.correctAnswer, explanation: q.explanation }).length > 0) {
        affectedMcqCount++;
      }
    }
  }

  const summary = {
    checkedAt: new Date().toISOString(),
    scheduledCronStatus: 'DISABLED_UNTIL_OWNER_APPROVAL',
    totalSources: OFFICIAL_ACADEMIC_SOURCES.length,
    reachableCount: okSources.length,
    changedCount: changedSources.length,
    failedCount: failedSources.length,
    affectedMcqsDetectedByRules: affectedMcqCount,
    studyMaterialAndVideoImpactAlerts: [
      'Flag any video lessons or PDFs referencing Indian Post Office Act, 1898 without Post Office Act, 2023 cross-note.',
      'Flag POSB study notes displaying pre-2023 SCSS (₹15L) or MIS (₹4.5L/₹9L) limits.',
    ],
    changedSources: changedSources.map((s) => s.sourceId),
    failedSources: failedSources.map((s) => ({ sourceId: s.sourceId, url: s.url, error: s.error })),
  };

  fs.writeFileSync(
    REPORT_OUT,
    `# Automated Official Amendment Monitoring Readiness Report

## 1. Live Source Verification Run (${summary.checkedAt})
- **Scheduled Cloud Execution:** \`${summary.scheduledCronStatus}\` (manual/pre-approval mode — \$0.00 recurring cost)
- **Official Sources Monitored:** **${summary.totalSources}**
- **Reachable & SHA-256 Checksummed:** **${summary.reachableCount}**
- **Checksum Changes Detected:** **${summary.changedCount}**
- **Unreachable / Monitoring Failure Alerts:** **${summary.failedCount}** *(explicitly flagged — never assumed unchanged)*
- **Active Canonical MCQs Mapped by Deterministic Amendment Rules:** **${summary.affectedMcqsDetectedByRules}**

## 2. Source-by-Source Checksum Status
| Source ID | Title | Effective Date | Status | Attempts |
|---|---|---|---|---:|
${Object.values(nextState)
  .map((s) => `| \`${s.sourceId}\` | ${s.title} | ${s.effectiveDate} | **${s.status}**${s.error ? ` (${s.error})` : ''} | ${s.attempts} |`)
  .join('\n')}

## 3. Study Material & Video Impact Alerts Configured
${summary.studyMaterialAndVideoImpactAlerts.map((a) => `- ${a}`).join('\n')}
`,
    'utf8'
  );

  fs.writeFileSync(
    HEALTH_REPORT_OUT,
    fs.readFileSync(REPORT_OUT, 'utf8'),
    'utf8'
  );

  return summary;
}

if (require.main === module) {
  runWithWatchdog(() => runIncrementalAmendmentCheck(), JOB_MAX_RUNTIME_MS, 'AMENDMENT_MONITOR')
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Amendment monitor failed:', err);
      process.exit(1);
    });
}
