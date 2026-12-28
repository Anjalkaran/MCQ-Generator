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
import { normalizeDate, checkIsPro, getMembershipSummary, formatReadableDate } from '@/lib/utils';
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
  const membership = getMembershipSummary(userData as any, userData.examCategory);
  const isPro = membership.hasTestSeriesAccess;

  // Separate active devices (max 2 most recent) vs older/inactive sessions and hide raw technical IDs
  const currentBrowserDeviceId =
    typeof window !== 'undefined' ? localStorage.getItem('anjalkaran_device_id') : null;
  const sortedDevices = [...devices].sort((a, b) => {
    const tA = normalizeDate(a.lastActiveAt)?.getTime() || 0;
    const tB = normalizeDate(b.lastActiveAt)?.getTime() || 0;
    return tB - tA;
  });
  const activeDevices = sortedDevices.slice(0, 2);
  const inactiveDevices = sortedDevices.slice(2);

  const parseFriendlyDevice = (d: DeviceItem, idx: number) => {
    const raw = (d.deviceLabel || '').trim();
    const isCurrent = Boolean(currentBrowserDeviceId && (d.deviceId === currentBrowserDeviceId || d.id === currentBrowserDeviceId));
    let name = raw || `Device ${idx + 1}`;
    let browser = 'Mobile / Web Browser';
    if (/chrome/i.test(raw)) browser = 'Google Chrome';
    else if (/safari/i.test(raw)) browser = 'Safari';
    else if (/firefox/i.test(raw)) browser = 'Firefox';
    else if (/edge/i.test(raw)) browser = 'Microsoft Edge';
    if (/android/i.test(raw)) name = 'Android Smartphone';
    else if (/iphone|ios/i.test(raw)) name = 'iPhone';
    else if (/windows/i.test(raw)) name = 'Windows Desktop';
    else if (/mac/i.test(raw)) name = 'Mac Computer';
    else if (/^(dev-|stg-|device_)/i.test(name)) name = idx === 0 ? 'Primary Smartphone' : `Registered Device ${idx + 1}`;
    const lastActive = formatReadableDate(d.lastActiveAt) || 'Recently active';
    return { name, browser, lastActive, isCurrent };
  };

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
              membership.tier === 'premium'
                ? 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200'
                : membership.tier === 'pro'
                ? 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D]'
                : membership.tier === 'expired'
                ? 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-red-50 text-[#D62927]'
                : 'shrink-0 whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700'
            }
          >
            {membership.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Selected Examination: </span>
            <span className="font-bold text-[#0F172A]">{userData.examCategory || 'MTS'}</span>
          </div>
          <div>
            <span className="text-slate-500">{membership.isExpired ? 'Expired On: ' : 'Valid Until: '}</span>
            <span className="font-bold text-[#0F172A]">
              {proValidUntilDate ? formatReadableDate(proValidUntilDate) : 'Free Account'}
            </span>
          </div>
        </div>

        {!isPro && (
          <Button asChild className="w-full min-h-[44px] bg-[#D62927] hover:bg-[#b8201e] rounded-xl font-semibold">
            <Link href="/dashboard/upgrade">
              <Crown className="h-4 w-4 mr-2 text-[#E8B529]" />
              {membership.isExpired ? 'Renew to Continue' : 'Upgrade Membership'}
            </Link>
          </Button>
        )}
      </section>

      {/* Quick Shortcuts (Study Planner, Progress, Leaderboard, Support, Admin) */}
      <section className="rounded-xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
        {[
          { label: 'Anjalkaran Bookstore', href: '/bookstore', icon: CreditCard },
          { label: 'My Book Orders & Tracking', href: '/dashboard/orders', icon: Smartphone },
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
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#D62927]" />
            Registered Devices
          </h2>
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
            Active: {activeDevices.length} of 2
          </span>
        </div>
        {devices.length === 0 ? (
          <p className="text-sm text-slate-600">No active premium video devices registered yet.</p>
        ) : (
          <div className="space-y-3">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Active Devices (Policy: up to 2 devices)</p>
              {activeDevices.map((d, idx) => {
                const info = parseFriendlyDevice(d, idx);
                return (
                  <div
                    key={d.id}
                    className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-[#0F172A] truncate">{info.name}</p>
                        {info.isCurrent && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-[#15803D]">
                            Current device
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {info.browser} • Last active: {info.lastActive}
                      </p>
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
                );
              })}
            </div>

            {inactiveDevices.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">
                  Inactive / Previous Sessions ({inactiveDevices.length}) — not counted toward active limit
                </p>
                {inactiveDevices.map((d, idx) => {
                  const info = parseFriendlyDevice(d, idx + 2);
                  return (
                    <div
                      key={d.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-700 truncate">{info.name}</p>
                        <p className="text-slate-500">
                          {info.browser} • Last active: {info.lastActive}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveDevice(d.id)}
                        className="text-red-600 shrink-0 min-h-[36px]"
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" />
                        Remove
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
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
