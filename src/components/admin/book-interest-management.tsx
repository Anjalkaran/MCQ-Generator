"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, Search, BookOpen } from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase';
import { NINE_PLANNED_BOOKS } from '@/lib/bookstore/interest-catalog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

export function BookInterestManagement() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [demandMatrix, setDemandMatrix] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<{ MTS: boolean; POSTMAN: boolean; PA: boolean }>({
    MTS: true,
    POSTMAN: true,
    PA: true,
  });
  const [search, setSearch] = useState('');
  const [examFilter, setExamFilter] = useState('ALL');
  const [contactFilter, setContactFilter] = useState('ALL');

  const getToken = async () => {
    const token = await getFirebaseAuth()?.currentUser?.getIdToken();
    if (!token) throw new Error('Administrator session expired.');
    return token;
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/bookstore/admin/interest', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load interest requests.');
      setRequests(Array.isArray(data.requests) ? data.requests : []);
      setMetrics(data.metrics || null);
      setDemandMatrix(Array.isArray(data.demandMatrix) ? data.demandMatrix : []);
      if (data.campaigns) setCampaigns(data.campaigns);
    } catch (e: any) {
      toast({ title: 'Load failed', description: e?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const downloadCsv = async (type: 'demand' | 'interest') => {
    try {
      const token = await getToken();
      const url =
        type === 'demand'
          ? '/api/bookstore/admin/interest?format=demand_csv'
          : '/api/bookstore/admin/interest?format=csv';
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `anjalkaran-book-${type}.csv`;
      a.click();
      URL.revokeObjectURL(href);
    } catch (e: any) {
      toast({ title: 'Export failed', description: e?.message, variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading Book Interest Demand Report...
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-hidden space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <BookOpen className="h-5 w-5 shrink-0 text-[#D62927]" />
            <span className="break-words">Printed Book Interest &amp; Printing Demand</span>
          </h2>
          <p className="text-xs text-slate-600 break-words">
            Public link: <span className="font-mono font-semibold">/book-request</span> • Synthetic QA records excluded from counts.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
          <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={() => downloadCsv('demand')}>
            <Download className="h-3.5 w-3.5 mr-1 shrink-0" /> Demand Summary CSV
          </Button>
          <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={() => downloadCsv('interest')}>
            <Download className="h-3.5 w-3.5 mr-1 shrink-0" /> Customer Responses CSV
          </Button>
        </div>
      </div>

      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {[
            { label: 'Unique Interested Customers', value: metrics.totalUniqueCustomers },
            { label: 'GDS to MTS Requests', value: metrics.mtsCount },
            { label: 'Postman / MG Requests', value: metrics.postmanCount },
            { label: 'PA / SA Requests', value: metrics.paCount },
            { label: 'Total Book Requests', value: metrics.totalBookRequests },
            { label: 'Today / Last 7 Days', value: `${metrics.dailyCount} / ${metrics.weeklyCount}` },
          ].map((s) => (
            <div key={s.label} className="min-w-0 bg-white border border-slate-200 rounded-xl p-3 sm:p-3.5">
              <p className="text-[11px] font-semibold text-slate-500 leading-tight">{s.label}</p>
              <p className="text-base sm:text-lg font-extrabold text-[#0F172A] mt-1">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {demandMatrix.length > 0 && (
        <div className="w-full min-w-0 bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-2">
          <h3 className="font-bold text-sm text-[#0F172A]">Printing Demand Report (9 Planned Books)</h3>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[540px] text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-3">Examination</th>
                  <th className="py-2 pr-3">Book Type</th>
                  <th className="py-2 px-2 text-right">English</th>
                  <th className="py-2 px-2 text-right">Tamil</th>
                  <th className="py-2 px-2 text-right">Hindi</th>
                  <th className="py-2 px-2 text-right">Not Interested</th>
                  <th className="py-2 pl-2 text-right">Total Interested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {demandMatrix.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2 pr-3 font-semibold text-[#0F172A] whitespace-nowrap">{row.examLabel}</td>
                    <td className="py-2 pr-3 text-slate-700">{row.bookLabel}</td>
                    <td className="py-2 px-2 text-right font-semibold">{row.english}</td>
                    <td className="py-2 px-2 text-right font-semibold">{row.tamil}</td>
                    <td className="py-2 px-2 text-right font-semibold">{row.hindi}</td>
                    <td className="py-2 px-2 text-right text-slate-500">{row.notInterested}</td>
                    <td className="py-2 pl-2 text-right font-extrabold text-[#D62927]">{row.totalInterested}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="font-bold text-[#0F172A]">Campaigns Enabled:</span>
          {(['MTS', 'POSTMAN', 'PA'] as const).map((code) => (
            <label key={code} className="flex items-center gap-1.5 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={campaigns[code]}
                onChange={async (e) => {
                  const next = { ...campaigns, [code]: e.target.checked };
                  setCampaigns(next);
                  const token = await getToken();
                  await fetch('/api/bookstore/admin/interest', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify({ campaigns: next }),
                  });
                  toast({ title: `${code} campaign ${e.target.checked ? 'enabled' : 'disabled'}` });
                }}
              />
              {code}
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by customer name or mobile..." className="pl-9 w-full" />
        </div>
        <select
          value={examFilter}
          onChange={(e) => setExamFilter(e.target.value)}
          className="h-10 w-full sm:w-auto rounded-md border border-slate-200 px-3 text-sm bg-white"
        >
          <option value="ALL">All Exams</option>
          <option value="MTS">GDS to MTS</option>
          <option value="POSTMAN">Postman / Mail Guard</option>
          <option value="PA">PA / SA</option>
        </select>
        <select
          value={contactFilter}
          onChange={(e) => setContactFilter(e.target.value)}
          className="h-10 w-full sm:w-auto rounded-md border border-slate-200 px-3 text-sm bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="NOTIFIED">Notified</option>
          <option value="CONVERTED">Converted</option>
        </select>
      </div>

      <div className="space-y-2">
        {requests
          .filter((r) => {
            if (examFilter !== 'ALL' && !(r.selectedExams || r.selectedBooks || []).includes(examFilter)) return false;
            if (contactFilter !== 'ALL' && (r.contactStatus || 'PENDING') !== contactFilter) return false;
            if (search.trim()) {
              const q = search.toLowerCase();
              return String(r.fullName || '').toLowerCase().includes(q) || String(r.mobile || '').includes(q);
            }
            return true;
          })
          .map((r) => {
            const bookResponseEntries = NINE_PLANNED_BOOKS.map((book) => {
              const val = r.bookResponses && typeof r.bookResponses === 'object' ? r.bookResponses[book.key] : undefined;
              if (!val) return null;
              return `${book.exam} ${book.bookLabel}: ${val === 'NOT_INTERESTED' ? 'Not Interested' : val}`;
            }).filter(Boolean) as string[];

            return (
              <div key={r.mobile || r.id} className="min-w-0 bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-1">
                  <p className="font-bold text-sm text-[#0F172A] break-words">
                    {r.fullName} — <span className="font-mono">{r.mobile}</span>
                    {r.hasUnverifiedAddition && (
                      <span className="ml-2 inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        Unverified Addition
                      </span>
                    )}
                  </p>
                  <p className="text-slate-600 break-words">
                    Exams: <strong>{(r.selectedExams || r.selectedBooks || []).join(', ')}</strong> • Registered:{' '}
                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '—'}
                  </p>
                  {bookResponseEntries.length > 0 && (
                    <p className="text-slate-500 break-words">
                      Selections: {bookResponseEntries.join(' | ')}
                    </p>
                  )}
                </div>
                <select
                  value={r.contactStatus || 'PENDING'}
                  onChange={async (e) => {
                    const nextStatus = e.target.value;
                    const token = await getToken();
                    await fetch('/api/bookstore/admin/interest', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ mobile: r.mobile || r.id, contactStatus: nextStatus }),
                    });
                    setRequests((prev) =>
                      prev.map((x) => ((x.mobile || x.id) === (r.mobile || r.id) ? { ...x, contactStatus: nextStatus } : x))
                    );
                    toast({ title: `Updated status to ${nextStatus}` });
                  }}
                  className="h-8 w-full sm:w-auto shrink-0 rounded border border-slate-200 px-2 text-xs bg-white font-semibold"
                >
                  <option value="PENDING">Pending</option>
                  <option value="NOTIFIED">Notified</option>
                  <option value="CONVERTED">Converted</option>
                </select>
              </div>
            );
          })}
      </div>
    </div>
  );
}
