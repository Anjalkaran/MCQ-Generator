"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Loader2,
  User,
  Crown,
  CreditCard,
  Smartphone,
  Wifi,
  Bell,
  CalendarCheck,
  TrendingUp,
  Trophy,
  MessageCircle,
  Star,
  Shield,
  Trash2,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { collection, getDocs, query, where, deleteDoc, doc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { getFirebaseAuth, getFirebaseDb } from '@/lib/firebase';
import { useDashboard } from '@/context/dashboard-context';
import { ProfileForm } from '@/components/dashboard/profile-form';
import { ChangePasswordForm } from '@/components/dashboard/change-password-form';
import { Button } from '@/components/ui/button';
import { normalizeDate, checkIsPro } from '@/lib/utils';
import { SUPPORT_WHATSAPP_URL } from '@/lib/constants';
import { useToast } from '@/hooks/use-toast';

interface PaymentItem {
  id: string;
  planName: string;
  amountInr: number;
  status: string;
  verifiedAt?: any;
  proValidUntil?: string;
}

interface DeviceItem {
  id: string;
  deviceId: string;
  deviceLabel?: string;
  lastActiveAt?: any;
}

export default function ProfilePage() {
  const { user, userData, isLoading, isAdmin, lowDataMode, setLowDataMode } = useDashboard();
  const router = useRouter();
  const { toast } = useToast();

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [notifDaily, setNotifDaily] = useState(true);
  const [notifAmendments, setNotifAmendments] = useState(true);

  useEffect(() => {
    try {
      setNotifDaily(localStorage.getItem('anjalkaran_notif_daily') !== 'false');
      setNotifAmendments(localStorage.getItem('anjalkaran_notif_amendments') !== 'false');
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadProfileExtras = async () => {
      if (!user?.uid) {
        setLoadingMeta(false);
        return;
      }
      try {
        const db = getFirebaseDb();
        if (!db) return;
        const [paySnap, devSnap] = await Promise.all([
          getDocs(query(collection(db, 'payments'), where('userId', '==', user.uid))),
          getDocs(collection(db, 'users', user.uid, 'devices')),
        ]);
        if (!active) return;
        setPayments(paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        setDevices(devSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      } catch (e) {
        console.error('Failed to load profile extras:', e);
      } finally {
        if (active) setLoadingMeta(false);
      }
    };
    loadProfileExtras();
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const handleRemoveDevice = async (deviceDocId: string) => {
    if (!user?.uid) return;
    try {
      const db = getFirebaseDb();
      if (!db) return;
      await deleteDoc(doc(db, 'users', user.uid, 'devices', deviceDocId));
      setDevices((prev) => prev.filter((d) => d.id !== deviceDocId));
      toast({ title: 'Device removed' });
    } catch (e: any) {
      toast({ title: 'Could not remove device', description: e.message, variant: 'destructive' });
    }
  };

  const handleLogout = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
    router.push('/');
  };

  if (isLoading) {
    return (
      <div className="flex h-64 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#D62927]" />
      </div>
    );
  }

  if (!userData || !user) {
    return (
      <div className="p-6 rounded-xl bg-white border border-slate-200 text-center space-y-2">
        <p className="font-semibold text-[#0F172A]">Please sign in to view your profile.</p>
      </div>
    );
  }

  const proValidUntilDate = normalizeDate(userData.proValidUntil);
  const isPro = checkIsPro(userData);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Profile &amp; Settings</h1>
        <p className="text-sm text-slate-600">
          Manage your account, membership, devices, and study preferences.
        </p>
      </div>

      {/* Membership & Account Card */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-11 w-11 rounded-full bg-[#FCE8E9] text-[#D62927] flex items-center justify-center shrink-0">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-[#0F172A] truncate">{userData.name}</p>
              <p className="text-xs text-slate-600 truncate">{userData.email}</p>
            </div>
          </div>
          <span
            className={
              isPro
                ? 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D]'
                : 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700'
            }
          >
            {isPro ? 'Pro' : 'Free'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Selected Examination: </span>
            <span className="font-bold text-[#0F172A]">{userData.examCategory || 'MTS'}</span>
          </div>
          <div>
            <span className="text-slate-500">Valid Until: </span>
            <span className="font-bold text-[#0F172A]">
              {isPro && proValidUntilDate ? format(proValidUntilDate, 'dd/MM/yyyy') : 'Free Tier'}
            </span>
          </div>
        </div>

        {!isPro && (
          <Button asChild className="w-full min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
            <Link href="/dashboard/upgrade">
              <Crown className="h-4 w-4 mr-2 text-[#E8B529]" />
              Upgrade Membership
            </Link>
          </Button>
        )}
      </section>

      {/* Quick Shortcuts (Study Planner, Progress, Leaderboard, Support, Admin) */}
      <section className="rounded-xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
        {[
          { label: 'Study Planner', href: '/dashboard/study-planner', icon: CalendarCheck },
          { label: 'Performance & Progress', href: '/dashboard/performance', icon: TrendingUp },
          { label: 'Leaderboard', href: '/dashboard/leaderboard', icon: Trophy },
          { label: 'Subscription & Plans', href: '/dashboard/upgrade', icon: Crown },
          { label: 'Send Feedback', href: '/dashboard/feedback', icon: Star },
          ...(isAdmin ? [{ label: 'Admin Panel 2.0', href: '/dashboard/admin', icon: Shield }] : []),
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between min-h-[52px] px-4 py-3 hover:bg-slate-50 text-sm font-semibold text-[#0F172A]"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-[#D62927]" />
                {item.label}
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          );
        })}

        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between min-h-[52px] px-4 py-3 hover:bg-slate-50 text-sm font-semibold text-[#15803D]"
        >
          <span className="flex items-center gap-3">
            <MessageCircle className="h-4 w-4" />
            WhatsApp Support
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </a>
      </section>

      {/* Low-Data Mode & Notification Preferences */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">App Preferences</h2>

        <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm text-[#0F172A]">
            <Wifi className="h-4 w-4 text-slate-500" />
            Low-Data Video Mode (saves mobile internet)
          </span>
          <input
            type="checkbox"
            checked={lowDataMode}
            onChange={(e) => setLowDataMode(e.target.checked)}
            className="h-5 w-5 accent-[#D62927]"
          />
        </label>

        <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm text-[#0F172A]">
            <Bell className="h-4 w-4 text-slate-500" />
            Daily Study Reminders
          </span>
          <input
            type="checkbox"
            checked={notifDaily}
            onChange={(e) => {
              setNotifDaily(e.target.checked);
              try {
                localStorage.setItem('anjalkaran_notif_daily', String(e.target.checked));
              } catch {}
            }}
            className="h-5 w-5 accent-[#D62927]"
          />
        </label>

        <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm text-[#0F172A]">
            <Bell className="h-4 w-4 text-slate-500" />
            Latest Postal Amendment Alerts
          </span>
          <input
            type="checkbox"
            checked={notifAmendments}
            onChange={(e) => {
              setNotifAmendments(e.target.checked);
              try {
                localStorage.setItem('anjalkaran_notif_amendments', String(e.target.checked));
              } catch {}
            }}
            className="h-5 w-5 accent-[#D62927]"
          />
        </label>
      </section>

      {/* Payment History */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#D62927]" />
          Payment History
        </h2>
        {loadingMeta ? (
          <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
        ) : payments.length === 0 ? (
          <p className="text-sm text-slate-600">No verified payments recorded on this account yet.</p>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100 flex items-center justify-between text-sm"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{p.planName}</p>
                  <p className="text-xs text-slate-500">ID: {p.id}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#0F172A]">₹{p.amountInr}</p>
                  <span className="text-[11px] font-semibold text-[#15803D] uppercase">{p.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Device Management */}
      <section className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-[#D62927]" />
          Registered Devices (Policy: up to 2 devices)
        </h2>
        {devices.length === 0 ? (
          <p className="text-sm text-slate-600">No active premium video devices registered yet.</p>
        ) : (
          <div className="space-y-2">
            {devices.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-100 flex items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] truncate">
                    {d.deviceLabel || d.deviceId}
                  </p>
                  <p className="text-xs text-slate-500 font-mono truncate">{d.deviceId}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleRemoveDevice(d.id)}
                  className="text-red-600 shrink-0 min-h-[38px]"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Existing Account Details & Password Forms (non-admin) */}
      {!isAdmin && (
        <div className="space-y-4">
          <ProfileForm user={user} userData={userData} />
          <ChangePasswordForm />
        </div>
      )}

      {/* Logout Button */}
      <Button
        type="button"
        variant="outline"
        onClick={handleLogout}
        className="w-full min-h-[48px] rounded-xl border-red-200 text-[#D62927] hover:bg-[#FCE8E9] font-semibold"
      >
        <LogOut className="h-4 w-4 mr-2" />
        Log Out
      </Button>
    </div>
  );
}
