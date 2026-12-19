"use client";

import React, { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { SUBSCRIPTION_PLANS } from '@/lib/subscriptions/plans';
import { Crown, CreditCard, ShieldCheck, Loader2, CheckCircle2, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LedgerEntry {
  id: string;
  userName?: string;
  userId?: string;
  planName?: string;
  amountInr?: number;
  status?: string;
  source?: string;
  proValidUntil?: string;
}

export function SubscriptionManagement() {
  const [payments, setPayments] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadPayments = async () => {
      try {
        const db = getFirebaseDb();
        if (!db) return;
        const snap = await getDocs(collection(db, 'payments'));
        if (!active) return;
        setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      } catch (e) {
        console.error('Failed to load payment ledger:', e);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPayments();
    return () => {
      active = false;
    };
  }, []);

  const totalRevenue = payments.reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">Subscription &amp; Payment Management</h2>
        <p className="text-sm text-slate-600">
          Authoritative server-side plan entitlements and verified Razorpay payment ledger. Draft Premium plans require explicit owner approval before activation.
        </p>
      </div>

      {/* Summary KPIs (Verified Data Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Verified Payments</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{payments.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Verified Ledger Total</p>
          <p className="text-2xl font-bold text-[#15803D] mt-1">₹{totalRevenue.toLocaleString('en-IN')}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase">Active Live Plans / Drafts</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">
            {SUBSCRIPTION_PLANS.filter((p) => p.isLive).length} Live •{' '}
            {SUBSCRIPTION_PLANS.filter((p) => !p.isLive).length} Draft
          </p>
        </div>
      </div>

      {/* Entitlement Catalog Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#E8B529]" />
            Configurable Plan Catalog (Live vs Draft)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-xs uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Validity</th>
                <th className="px-4 py-3">Exams</th>
                <th className="px-4 py-3">Video Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SUBSCRIPTION_PLANS.map((plan) => (
                <tr key={plan.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{plan.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded uppercase',
                        plan.isLive
                          ? 'bg-emerald-50 text-[#15803D]'
                          : 'bg-amber-50 text-amber-700'
                      )}
                    >
                      {plan.isLive ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {plan.isLive ? 'Live' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#0F172A]">₹{plan.priceInr}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {plan.priceInr === 0
                      ? 'Unlimited'
                      : plan.validityType === 'calendar_month'
                      ? '1 Calendar Month'
                      : `${plan.validityDays} Fixed Days`}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {plan.examEntitlements.join(', ')}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {plan.features.videoAccess === 'all_premium' ? (
                      <span className="text-[#D62927]">All Protected Premium</span>
                    ) : (
                      <span className="text-slate-600">Free Demo Only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified Payment Ledger */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#D62927]" />
            Verified Payment Ledger
          </h3>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Server-Verified Only
          </span>
        </div>

        {loading ? (
          <div className="p-8 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#D62927]" />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-600">
            No verified payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Payment ID</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.id}</td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{p.userName || p.userId}</td>
                    <td className="px-4 py-3 text-slate-700">{p.planName}</td>
                    <td className="px-4 py-3 font-bold text-[#0F172A]">₹{p.amountInr}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.source || 'verified'}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#15803D] uppercase">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
