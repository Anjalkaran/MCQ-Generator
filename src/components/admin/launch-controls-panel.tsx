"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Save, ShieldCheck, Clock } from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  DEFAULT_LAUNCH_CONTROLS,
  type AvailabilityStatus,
  type LaunchControlsConfig,
  type LaunchExamCode,
} from '@/lib/launch-controls';

const EXAMS: { code: LaunchExamCode; label: string }[] = [
  { code: 'MTS', label: 'GDS to MTS' },
  { code: 'POSTMAN', label: 'Postman / Mail Guard' },
  { code: 'PA', label: 'PA / SA' },
];

const OFFERINGS: { key: keyof Omit<LaunchControlsConfig, 'updatedAt' | 'updatedBy'>; label: string; desc: string }[] = [
  { key: 'testBatch', label: 'Test Batch', desc: '90-day MCQ, Topic, Syllabus, Daily, Weekly & Mock Tests' },
  { key: 'completeCourse', label: 'Complete Course', desc: 'Video Masterclasses, Study PDFs & Full Tests (and Upgrades)' },
  { key: 'printedBookInterest', label: 'Printed Book Interest (/book-request)', desc: 'Public free registration link for printing demand' },
  { key: 'printedBookSales', label: 'Printed Book Sales (/bookstore)', desc: 'Physical book checkout & Razorpay book orders' },
];

export function LaunchControlsPanel() {
  const { toast } = useToast();
  const [controls, setControls] = useState<LaunchControlsConfig>(DEFAULT_LAUNCH_CONTROLS);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reason, setReason] = useState('');

  const loadControls = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) throw new Error('Administrator session expired.');
      const res = await fetch('/api/launch-controls?audit=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.controls) {
        setControls(data.controls);
        setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      }
    } catch (e: any) {
      toast({ title: 'Load failed', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadControls();
  }, [loadControls]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) throw new Error('Administrator session expired.');
      const res = await fetch('/api/launch-controls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...controls, reason: reason.trim() || 'Admin availability update' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save launch controls.');
      setControls(data.controls);
      setReason('');
      toast({ title: 'Availability Settings Saved', description: 'Enforced immediately across frontend and APIs.' });
      await loadControls();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading Launch &amp; Availability Controls...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#D62927]" /> Course &amp; Bookstore Availability Controls
            </h2>
            <p className="text-xs text-slate-600">
              Control registration and sales per examination without developer assistance or redeployment. Changes are enforced server-side and audited.
            </p>
          </div>
          {controls.updatedAt && (
            <span className="text-[11px] text-slate-500">
              Last updated: {new Date(controls.updatedAt).toLocaleString('en-IN')} by {controls.updatedBy || 'Admin'}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2.5 pr-4">Offering</th>
                {EXAMS.map((ex) => (
                  <th key={ex.code} className="py-2.5 px-2">{ex.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OFFERINGS.map((off) => (
                <tr key={off.key}>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-[#0F172A]">{off.label}</p>
                    <p className="text-xs text-slate-500">{off.desc}</p>
                  </td>
                  {EXAMS.map((ex) => (
                    <td key={ex.code} className="py-3 px-2">
                      <select
                        value={controls[off.key][ex.code]}
                        onChange={(e) =>
                          setControls((prev) => ({
                            ...prev,
                            [off.key]: {
                              ...prev[off.key],
                              [ex.code]: e.target.value as AvailabilityStatus,
                            },
                          }))
                        }
                        className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold bg-white"
                      >
                        <option value="OPEN">Registration Open</option>
                        <option value="COMING_SOON">Coming Soon</option>
                        <option value="CLOSED">Temporarily Closed</option>
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional audit note (e.g. Opening Complete Course for MTS)"
            className="flex-1"
          />
          <Button onClick={handleSave} disabled={saving} className="bg-[#D62927] hover:bg-[#b8201e] text-white font-bold">
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Save className="h-4 w-4 mr-1.5" />}
            Save Availability Settings
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-slate-500" /> Availability Change Audit Log
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No availability changes recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{log.adminEmail || 'Admin'}</strong>: {log.reason || 'Updated launch controls'}
                </span>
                <span className="text-slate-500">
                  {log.updatedAt ? new Date(log.updatedAt).toLocaleString('en-IN') : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
