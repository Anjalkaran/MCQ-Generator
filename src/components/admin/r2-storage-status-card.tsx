"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { HardDrive, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StorageUsageResponse {
  configured: boolean;
  bucketName: string | null;
  objectCount: number;
  videoCount: number;
  thumbnailCount: number;
  subtitleCount: number;
  totalBytes: number;
  totalGB: number;
  totalDecimalGB: number;
  totalBinaryGiB: number;
  warningLevel: 'OK' | 'WARN_7GB' | 'WARN_9GB' | 'CRITICAL_10GB';
  message: string;
  disclaimer?: string;
}

export function R2StorageStatusCard({
  lessonsCount,
  materialsCount,
  compact = false,
}: {
  lessonsCount?: number;
  materialsCount?: number;
  compact?: boolean;
}) {
  const [usage, setUsage] = useState<StorageUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) throw new Error('Administrator session required.');
      const res = await fetch('/api/video/storage-usage', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load R2 storage usage.');
      setUsage(data);
    } catch (e: any) {
      setError(e?.message || 'Unable to load R2 storage status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const isWarning = usage && usage.warningLevel !== 'OK';
  const isCritical = usage?.warningLevel === 'CRITICAL_10GB' || usage?.warningLevel === 'WARN_9GB';

  if (compact) {
    return (
      <div
        className={cn(
          'rounded-xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2',
          isCritical
            ? 'bg-red-50 border-red-200 text-red-900'
            : isWarning
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        )}
      >
        <div className="flex items-start sm:items-center gap-2">
          {isWarning ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5 sm:mt-0" />
          ) : (
            <HardDrive className="h-4 w-4 shrink-0 text-slate-500 mt-0.5 sm:mt-0" />
          )}
          <div>
            {loading ? (
              <span>Checking private Cloudflare R2 storage usage...</span>
            ) : error ? (
              <span>R2 storage status unavailable: {error}</span>
            ) : usage ? (
              <span>
                <strong>R2 Bucket ({usage.bucketName || 'staging'}):</strong>{' '}
                {usage.totalDecimalGB} GB / 10 GB free allowance ({usage.videoCount} videos, {usage.objectCount} objects) —{' '}
                <span className="font-semibold">{usage.warningLevel}</span>
              </span>
            ) : null}
          </div>
        </div>
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs self-start sm:self-auto" onClick={loadUsage} disabled={loading}>
          <RefreshCw className={cn('h-3 w-3 mr-1', loading && 'animate-spin')} /> Refresh
        </Button>
      </div>
    );
  }

  return (
    <Card className="border-slate-200">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <HardDrive className="h-5 w-5 text-[#D62927]" /> Private Cloudflare R2 Storage
          </CardTitle>
          <CardDescription>
            Videos and protected PDFs are stored privately with short-lived signed URLs (600s TTL) and zero egress fees.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={loadUsage} disabled={loading}>
          <RefreshCw className={cn('h-3.5 w-3.5 mr-1', loading && 'animate-spin')} /> Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">R2 Used (Decimal GB)</p>
            <p className="text-xl font-bold text-[#0F172A] mt-0.5">
              {loading ? '...' : usage ? `${usage.totalDecimalGB} GB` : 'N/A'}
            </p>
            {usage && <p className="text-[11px] text-slate-500">{usage.totalBinaryGiB} GiB binary</p>}
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Stored Objects</p>
            <p className="text-xl font-bold text-[#0F172A] mt-0.5">
              {loading ? '...' : usage ? usage.objectCount : 'N/A'}
            </p>
            {usage && (
              <p className="text-[11px] text-slate-500">
                {usage.videoCount} videos • {usage.thumbnailCount} thumbs • {usage.subtitleCount} subs
              </p>
            )}
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Video Lessons</p>
            <p className="text-xl font-bold text-[#0F172A] mt-0.5">{lessonsCount ?? '—'}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Study Materials</p>
            <p className="text-xl font-bold text-[#0F172A] mt-0.5">{materialsCount ?? '—'}</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        )}

        {usage && (
          <div
            className={cn(
              'p-3.5 rounded-xl border text-xs space-y-1',
              isCritical
                ? 'bg-red-50 border-red-200 text-red-900'
                : isWarning
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            )}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {isWarning ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              <span>Status: {usage.warningLevel} (Thresholds: 7 GB / 9 GB / 10 GB)</span>
            </div>
            <p>{usage.message}</p>
            {usage.disclaimer && <p className="text-[11px] opacity-80">{usage.disclaimer}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
