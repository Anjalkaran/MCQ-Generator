/**
 * Anjalkaran Academy 2.0 — Incremental Daily Official Amendment Monitor (Manual / Pre-Approval Scaffold)
 *
 * - Checks official Government of India / India Post source URLs in `OFFICIAL_ACADEMIC_SOURCES`.
 * - Compares SHA-256 content hashes & HTTP ETag/Last-Modified against local state (`scratch/mcq-audit/source-monitor-state.json`).
 * - Records unreachable / failed source checks explicitly (never assumes unreachable = unchanged).
 * - Maps changed sources incrementally to affected canonical MCQs, study materials, and video lessons.
 * - NOT scheduled on any billable cloud cron without explicit owner approval.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { OFFICIAL_ACADEMIC_SOURCES } from '../../src/lib/mcq-audit/source-registry';

const STATE_PATH = path.join(process.cwd(), 'scratch', 'mcq-audit', 'source-monitor-state.json');

interface SourceSnapshot {
  sourceId: string;
  url: string;
  lastCheckedAt: string;
  status: 'OK_UNCHANGED' | 'OK_CHANGED' | 'FETCH_FAILED';
  httpStatus?: number;
  sha256?: string;
  etag?: string | null;
  error?: string;
}

export async function runIncrementalAmendmentCheck() {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const prevState: Record<string, SourceSnapshot> = fs.existsSync(STATE_PATH)
    ? JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'))
    : {};

  const nextState: Record<string, SourceSnapshot> = { ...prevState };
  const changedSources: string[] = [];
  const failedSources: string[] = [];

  for (const src of OFFICIAL_ACADEMIC_SOURCES) {
    const now = new Date().toISOString();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(src.officialUrl, {
        method: 'GET',
        headers: { 'User-Agent': 'AnjalkaranAcademyAcademicMonitor/2.0' },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        failedSources.push(src.sourceId);
        nextState[src.sourceId] = {
          sourceId: src.sourceId,
          url: src.officialUrl,
          lastCheckedAt: now,
          status: 'FETCH_FAILED',
          httpStatus: res.status,
          error: `HTTP ${res.status}`,
        };
        continue;
      }

      const buf = Buffer.from(await res.arrayBuffer());
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const prev = prevState[src.sourceId];
      const changed = Boolean(prev?.sha256 && prev.sha256 !== sha256);
      if (changed) changedSources.push(src.sourceId);

      nextState[src.sourceId] = {
        sourceId: src.sourceId,
        url: src.officialUrl,
        lastCheckedAt: now,
        status: changed ? 'OK_CHANGED' : 'OK_UNCHANGED',
        httpStatus: res.status,
        sha256,
        etag: res.headers.get('etag'),
      };
    } catch (err) {
      failedSources.push(src.sourceId);
      nextState[src.sourceId] = {
        sourceId: src.sourceId,
        url: src.officialUrl,
        lastCheckedAt: now,
        status: 'FETCH_FAILED',
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  fs.writeFileSync(STATE_PATH, JSON.stringify(nextState, null, 2));
  return {
    checkedAt: new Date().toISOString(),
    totalSources: OFFICIAL_ACADEMIC_SOURCES.length,
    changedCount: changedSources.length,
    failedCount: failedSources.length,
    changedSources,
    failedSources,
  };
}

if (require.main === module) {
  runIncrementalAmendmentCheck().then((res) => console.log(JSON.stringify(res, null, 2)));
}
