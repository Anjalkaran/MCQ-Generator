"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
import { SUBSCRIPTION_PLANS } from '@/lib/subscriptions/plans';
import {
  COURSE_PACKAGES,
  DEFAULT_EXAM_CYCLES,
  UPGRADE_POLICY,
  type ExamCycleConfig,
  type PurchasableExamCode,
} from '@/lib/subscriptions/course-catalog';
import { resolveExamEntitlement } from '@/lib/subscriptions/entitlements';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  History,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type AdminSubTab = 'pricing' | 'cycles' | 'students' | 'ledger';

export function SubscriptionManagement() {
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminSubTab>('pricing');
  const [payments, setPayments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [cycles, setCycles] = useState<Record<PurchasableExamCode, ExamCycleConfig>>(DEFAULT_EXAM_CYCLES);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Student filters
  const [searchQ, setSearchQ] = useState('');
  const [examFilter, setExamFilter] = useState<'ALL' | PurchasableExamCode>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'complete' | 'test_batch' | 'legacy'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'expired'>('ALL');

  // Cycle edit state
  const [editCycleExam, setEditCycleExam] = useState<PurchasableExamCode>('MTS');
  const [cycleDate, setCycleDate] = useState('');
  const [cycleRevisedDate, setCycleRevisedDate] = useState('');
  const [cycleStatus, setCycleStatus] = useState<ExamCycleConfig['status']>('UPCOMING_TBA');
  const [cycleReason, setCycleReason] = useState('');

  // Manual grant state
  const [manualUserId, setManualUserId] = useState('');
  const [manualExam, setManualExam] = useState<PurchasableExamCode>('MTS');
  const [manualType, setManualType] = useState<'complete' | 'test_batch'>('complete');
  const [manualStatus, setManualStatus] = useState<'active' | 'revoked'>('active');
  const [manualReason, setManualReason] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const db = getFirebaseDb();
      if (!db) return;
      const [paySnap, userSnap, cycSnap, logSnap, resSnap] = await Promise.all([
        getDocs(collection(db, 'payments')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'examCycles')),
        getDocs(collection(db, 'subscriptionAuditLogs')).catch(() => null),
        getDocs(collection(db, 'creditReservations')).catch(() => null),
      ]);
      setPayments(paySnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setUsers(userSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (resSnap) setReservations(resSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

      const merged = { ...DEFAULT_EXAM_CYCLES };
      cycSnap.docs.forEach((d) => {
        const k = d.id.toUpperCase() as PurchasableExamCode;
        if (k === 'MTS' || k === 'POSTMAN' || k === 'PA') {
          merged[k] = { ...merged[k], ...(d.data() as Partial<ExamCycleConfig>) };
        }
      });
      setCycles(merged);
      if (logSnap) {
        setAuditLogs(
          logSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a: any, b: any) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
        );
      }
    } catch (e) {
      console.error('Failed to load subscription management data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const totalRevenue = payments
    .filter((p) => p.status === 'verified' && p.refundStatus !== 'refunded')
    .reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);

  const filteredStudents = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return users
      .map((u) => {
        const ents = (['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).map((ex) =>
          resolveExamEntitlement(u, ex, cycles)
        );
        const paidEnts = ents.filter((e) => e.status !== 'none');
        return { u, paidEnts };
      })
      .filter(({ u, paidEnts }) => {
        if (paidEnts.length === 0 && !u.isPro) return false;
        if (q) {
          const hay = `${u.name || ''} ${u.email || ''} ${u.id || ''} ${u.phone || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return paidEnts.some((e) => {
          if (examFilter !== 'ALL' && e.examCategory !== examFilter) return false;
          if (typeFilter === 'complete' && e.courseType !== 'complete') return false;
          if (typeFilter === 'test_batch' && e.courseType !== 'test_batch') return false;
          if (typeFilter === 'legacy' && !e.isLegacy) return false;
          if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
          return true;
        });
      });
  }, [users, cycles, searchQ, examFilter, typeFilter, statusFilter]);

  const callAdminApi = async (payload: Record<string, any>) => {
    const token = await getFirebaseAuth()?.currentUser?.getIdToken();
    if (!token) throw new Error('Admin session token missing.');
    const res = await fetch('/api/admin/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Admin action failed.');
    return data;
  };

  const handleCycleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleReason.trim()) {
      toast({ title: 'Audit reason required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const res = await callAdminApi({
        action: 'update_exam_cycle',
        examCategory: editCycleExam,
        examDate: cycleDate || null,
        revisedExamDate: cycleRevisedDate || null,
        courseAccessExpiry: cycleRevisedDate || cycleDate || null,
        status: cycleStatus,
        reason: cycleReason.trim(),
      });
      toast({ title: 'Exam Cycle Updated', description: `${editCycleExam} updated (${res.updatedUsers} active students synced).` });
      setCycleReason('');
      await loadAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUserId.trim() || !manualReason.trim()) {
      toast({ title: 'Student UID and audit reason are required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await callAdminApi({
        action: 'manual_entitlement',
        targetUserId: manualUserId.trim(),
        examCategory: manualExam,
        courseType: manualType,
        status: manualStatus,
        reason: manualReason.trim(),
      });
      toast({ title: 'Entitlement Updated', description: `${manualExam} (${manualType}) set to ${manualStatus}.` });
      setManualReason('');
      await loadAll();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Course Pricing Master &amp; Subscription Management</h2>
        <p className="text-sm text-slate-600">
          Authoritative 14-package catalog, examination-cycle validity, legacy Pro preservation, and audited entitlements.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Approved Packages</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{COURSE_PACKAGES.length} + IP Hold</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Legacy Pro Plans</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">
            {SUBSCRIPTION_PLANS.filter((p) => p.tier === 'pro').length} Preserved
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Verified Payments</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{payments.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Net Verified Ledger</p>
          <p className="text-2xl font-bold text-[#15803D] mt-1">₹{totalRevenue.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'pricing', label: 'Pricing Master (14)', icon: Crown },
          { id: 'cycles', label: 'Exam Cycles', icon: Calendar },
          { id: 'students', label: 'Student Subscriptions', icon: Users },
          { id: 'ledger', label: 'Payments & Audit Logs', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminSubTab)}
              className={cn(
                'px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors',
                tab === item.id ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Pricing Master */}
      {tab === 'pricing' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-base font-bold text-[#0F172A]">Authoritative Course Pricing Master (v2026.12.v1)</h3>
              <span className="text-xs font-bold px-2.5 py-1 rounded bg-amber-50 text-amber-800 flex items-center gap-1">
                <Lock className="h-3 w-3" /> IP Courses: Coming Soon (Server-Blocked)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] text-xs uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Package ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Exams</th>
                    <th className="px-4 py-3">Price (Paise)</th>
                    <th className="px-4 py-3">Validity</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COURSE_PACKAGES.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{pkg.id}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{pkg.name}</td>
                      <td className="px-4 py-2.5 capitalize">{pkg.courseType.replace('_', ' ')}</td>
                      <td className="px-4 py-2.5">{pkg.includedExams.join(' + ')}</td>
                      <td className="px-4 py-2.5 font-bold text-[#0F172A]">
                        ₹{pkg.priceInr.toLocaleString('en-IN')} ({pkg.priceInPaise})
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {pkg.validityType === 'exam_cycle' ? 'Until Applicable Exam' : '90 Days'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#15803D]">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </span>
                      </td>
                    </tr>
                  ))}
                  {SUBSCRIPTION_PLANS.filter((p) => p.tier === 'pro').map((lp) => (
                    <tr key={lp.id} className="bg-slate-50/50">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{lp.id}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700">{lp.name}</td>
                      <td className="px-4 py-2.5 text-xs">Legacy Pro</td>
                      <td className="px-4 py-2.5 text-xs">{lp.examEntitlements.join(', ')}</td>
                      <td className="px-4 py-2.5 font-bold text-slate-700">₹{lp.priceInr}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">1 Calendar Month</td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">LEGACY</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 text-xs text-emerald-950 space-y-1">
            <div>
              <strong>Approved Upgrade Policy ({UPGRADE_POLICY.version}) — Active in Staging:</strong> Standalone upgrades: MTS ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_mts / 100}, Postman ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_postman / 100}, PA/SA ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_pa / 100}.
            </div>
            <div>
              Combined upgrades: Postman+MTS ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_postman_mts / 100}, PA+MTS ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_pa_mts / 100}, PA+Postman ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_pa_postman / 100}, All 3 ₹{UPGRADE_POLICY.standardUpgradeExamplesPaise.complete_pa_postman_mts / 100}.
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Exam Cycles */}
      {tab === 'cycles' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            {(['MTS', 'POSTMAN', 'PA'] as PurchasableExamCode[]).map((ex) => {
              const c = cycles[ex];
              return (
                <div key={ex} className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A]">{ex} — {c.cycleId}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{c.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">Notification: {c.notificationRef}</p>
                  <p className="text-xs text-slate-600">
                    Exam Date: {c.examDate || 'TBA'} | Revised Date: {c.revisedExamDate || 'None'}
                  </p>
                  <p className="text-xs text-[#15803D] font-semibold">
                    Course Access Expiry: {c.courseAccessExpiry || 'Valid until announced examination'}
                  </p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCycleSave} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Update / Postpone Examination Cycle</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">Examination</label>
                <select
                  value={editCycleExam}
                  onChange={(e) => setEditCycleExam(e.target.value as PurchasableExamCode)}
                  className="w-full mt-1 rounded-md border border-slate-200 p-2 text-sm"
                >
                  <option value="MTS">MTS</option>
                  <option value="POSTMAN">POSTMAN</option>
                  <option value="PA">PA / SA</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Cycle Status</label>
                <select
                  value={cycleStatus}
                  onChange={(e) => setCycleStatus(e.target.value as ExamCycleConfig['status'])}
                  className="w-full mt-1 rounded-md border border-slate-200 p-2 text-sm"
                >
                  <option value="UPCOMING_TBA">UPCOMING_TBA</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                  <option value="POSTPONED">POSTPONED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">Official Exam Date</label>
                <Input type="date" value={cycleDate} onChange={(e) => setCycleDate(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Revised / Postponed Date</label>
                <Input type="date" value={cycleRevisedDate} onChange={(e) => setCycleRevisedDate(e.target.value)} className="mt-1" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Audit Reason (Mandatory)</label>
              <Input
                value={cycleReason}
                onChange={(e) => setCycleReason(e.target.value)}
                placeholder="e.g., Official DoP notification postponing exam"
                className="mt-1"
              />
            </div>
            <Button type="submit" disabled={saving} className="w-full bg-[#0F172A] text-white">
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Cycle &amp; Sync Complete Course Expiries
            </Button>
          </form>
        </div>
      )}

      {/* Tab 3: Student Subscriptions & Manual Entitlement */}
      {tab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center bg-white p-3 rounded-xl border border-slate-200">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search student name, email, phone, UID..."
                className="pl-9"
              />
            </div>
            <select value={examFilter} onChange={(e) => setExamFilter(e.target.value as any)} className="rounded-md border p-2 text-xs">
              <option value="ALL">All Exams</option>
              <option value="MTS">MTS</option>
              <option value="POSTMAN">POSTMAN</option>
              <option value="PA">PA / SA</option>
            </select>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="rounded-md border p-2 text-xs">
              <option value="ALL">All Types</option>
              <option value="complete">Complete Course</option>
              <option value="test_batch">Test Batch</option>
              <option value="legacy">Legacy Pro</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="rounded-md border p-2 text-xs">
              <option value="ALL">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
            </select>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] uppercase text-slate-600 border-b">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Entitlements</th>
                  <th className="px-4 py-3">UID</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredStudents.slice(0, 50).map(({ u, paidEnts }) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0F172A]">{u.name || 'Student'}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      {paidEnts.map((e) => (
                        <div key={e.examCategory} className="flex items-center gap-2">
                          <span className="font-bold">{e.examCategory}</span>
                          <span>{e.packageName}</span>
                          <span className={cn('px-1.5 py-0.5 rounded font-bold uppercase', e.status === 'active' ? 'bg-emerald-50 text-[#15803D]' : 'bg-amber-50 text-amber-700')}>
                            {e.status}
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">{u.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleManualGrant} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A]">Authorised Manual Entitlement Management (Audited)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <Input value={manualUserId} onChange={(e) => setManualUserId(e.target.value)} placeholder="Student UID" />
              <select value={manualExam} onChange={(e) => setManualExam(e.target.value as any)} className="rounded-md border p-2 text-sm">
                <option value="MTS">MTS</option>
                <option value="POSTMAN">POSTMAN</option>
                <option value="PA">PA / SA</option>
              </select>
              <select value={manualType} onChange={(e) => setManualType(e.target.value as any)} className="rounded-md border p-2 text-sm">
                <option value="complete">Complete Course</option>
                <option value="test_batch">Test Batch (90d)</option>
              </select>
              <select value={manualStatus} onChange={(e) => setManualStatus(e.target.value as any)} className="rounded-md border p-2 text-sm">
                <option value="active">Active</option>
                <option value="revoked">Revoked</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Input value={manualReason} onChange={(e) => setManualReason(e.target.value)} placeholder="Mandatory audit reason..." className="flex-1" />
              <Button type="submit" disabled={saving} className="bg-[#D62927] text-white">Apply</Button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 4: Payments & Audit History */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
            <div className="p-4 border-b flex items-center gap-2 font-bold text-[#0F172A]">
              <CreditCard className="h-4 w-4 text-[#15803D]" /> Verified Payment &amp; Refund Ledger (Read-Only)
            </div>
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">Loading...</div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8FAFC] uppercase text-slate-600 border-b">
                  <tr>
                    <th className="px-4 py-3">Payment ID</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Amount / Credit</th>
                    <th className="px-4 py-3">Status / Refund</th>
                    <th className="px-4 py-3">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono">{p.id}</td>
                      <td className="px-4 py-2.5">{p.userName || p.userId}</td>
                      <td className="px-4 py-2.5">{p.planName || p.planId}</td>
                      <td className="px-4 py-2.5 font-bold">
                        ₹{p.amountInr}
                        {p.consumedCreditPaise ? <span className="block text-[10px] text-amber-700">Credit consumed: ₹{p.consumedCreditPaise / 100}</span> : null}
                        {p.appliedUpgradeCreditPaise ? <span className="block text-[10px] text-[#15803D]">Upgrade credit: ₹{p.appliedUpgradeCreditPaise / 100}</span> : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#15803D] font-bold uppercase mr-1">{p.status}</span>
                        {p.refundStatus === 'refunded' && (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-[#D62927] font-bold uppercase">REFUNDED</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {p.status === 'verified' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={async () => {
                              const tok = await getFirebaseAuth()?.currentUser?.getIdToken();
                              if (!tok) return;
                              const res = await fetch(`/api/payment/receipt?paymentId=${encodeURIComponent(p.id)}`, {
                                headers: { Authorization: `Bearer ${tok}` },
                              });
                              if (!res.ok) return;
                              const blob = await res.blob();
                              const u = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = u;
                              a.download = `Anjalkaran-Receipt-${p.id.slice(-10)}.pdf`;
                              a.click();
                              URL.revokeObjectURL(u);
                            }}
                          >
                            <Download className="h-3 w-3 mr-1" /> PDF
                          </Button>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#0F172A]">Upgrade Credit Reservations &amp; Consumption ({reservations.length})</h3>
            {reservations.length === 0 ? (
              <p className="text-xs text-slate-500">No upgrade credit reservations recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {reservations.map((r) => (
                  <div key={r.id} className="border-b border-slate-100 pb-1.5 flex flex-wrap justify-between gap-2">
                    <span><strong>{r.targetPackageId}</strong> — Credit: ₹{(r.totalCreditPaise || 0) / 100} | Payable: ₹{(r.finalPayablePaise || 0) / 100}</span>
                    <span className="uppercase font-bold text-slate-700">{r.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0F172A]" /> Admin Subscription Audit History ({auditLogs.length})
            </h3>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No admin subscription modifications recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {auditLogs.map((l) => (
                  <div key={l.id} className="border-b border-slate-100 pb-1.5 flex flex-wrap justify-between gap-2">
                    <span><strong>{l.action}</strong> — {l.reason} ({l.adminEmail || l.adminUid})</span>
                    <span className="text-slate-500">{l.timestamp}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
