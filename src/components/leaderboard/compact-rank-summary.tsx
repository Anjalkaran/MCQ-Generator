"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboard } from '@/context/dashboard-context';
import { Trophy, ArrowRight, TrendingUp, Shield } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function CompactRankSummary() {
  const { user, userData, preferredLanguage } = useDashboard();
  const [summary, setSummary] = useState<any>(null);

  const rawExam = String(userData?.examCategory || 'MTS').toUpperCase();
  const exam = rawExam === 'POSTMAN' ? 'POSTMAN' : rawExam === 'PA' ? 'PA' : 'MTS';
  const isIp = rawExam === 'IP' || rawExam === 'GROUP B';

  useEffect(() => {
    if (!user || isIp) return;
    let active = true;
    user
      .getIdToken()
      .then((tok) =>
        fetch(`/api/leaderboard?exam=${exam}&period=weekly&page=1&pageSize=5`, {
          headers: { Authorization: `Bearer ${tok}` },
        })
      )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setSummary(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, exam, isIp]);

  if (!user || isIp) return null;

  const entry = summary?.viewerSummary?.entry;
  const optedOut = summary?.viewerSummary?.rankingOptOut;
  const title =
    preferredLanguage === 'Tamil'
      ? `${exam} வாராந்திர தரவரிசை`
      : preferredLanguage === 'Hindi'
      ? `${exam} साप्ताहिक रैंकिंग`
      : `${exam} Weekly Standing`;

  return (
    <Card className="border-slate-200 bg-[#F8FAFC]">
      <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#0F172A] text-[#E8B529] flex items-center justify-center shrink-0">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
              <span>{title}</span>
              {optedOut && (
                <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                  <Shield className="h-2.5 w-2.5" /> Private
                </span>
              )}
            </div>
            {entry ? (
              <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2 flex-wrap">
                <span>
                  {entry.eligible && entry.rank > 0 ? `Rank #${entry.rank}` : 'Building Eligibility'}
                </span>
                <span className="text-slate-400">•</span>
                <span>{entry.points} pts</span>
                <span className="text-slate-400">•</span>
                <span className="text-[#15803D]">{entry.firstAttemptAccuracyPct}% 1st-Attempt Acc.</span>
                {typeof entry.rankMovement === 'number' && entry.rankMovement !== 0 && (
                  <span className="inline-flex items-center text-xs text-[#15803D]">
                    <TrendingUp className="h-3 w-3 mr-0.5" />
                    {entry.rankMovement > 0 ? `+${entry.rankMovement}` : entry.rankMovement}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-600">
                Complete practice &amp; mock tests to build your {exam} weekly ranking.
              </div>
            )}
          </div>
        </div>

        <Link href="/dashboard/leaderboard">
          <Button variant="outline" size="sm" className="text-xs font-bold border-slate-300">
            Leaderboard <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
