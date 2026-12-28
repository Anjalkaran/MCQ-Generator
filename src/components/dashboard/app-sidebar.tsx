"use client";

import React, { useState, useCallback, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Home,
  BookOpen,
  CheckSquare,
  ClipboardList,
  TrendingUp,
  User as UserIcon,
  LogOut,
  Shield,
  Users,
  Crown,
} from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { checkIsPro, normalizeDate, getMembershipSummary, formatReadableDate } from '@/lib/utils';
import { useDashboard } from '@/context/dashboard-context';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const DESKTOP_NAV = [
  {
    label: 'Home',
    href: '/dashboard',
    icon: Home,
    match: (p: string) => p === '/dashboard' || p.startsWith('/dashboard/courses'),
  },
  {
    label: 'Learn',
    href: '/dashboard/syllabus',
    icon: BookOpen,
    match: (p: string) =>
      p.startsWith('/dashboard/syllabus') ||
      p.startsWith('/dashboard/video-classes') ||
      p.startsWith('/dashboard/study-material') ||
      p.startsWith('/dashboard/amendments') ||
      p.startsWith('/dashboard/pyq') ||
      p.startsWith('/dashboard/bookmarks'),
  },
  {
    label: 'Practice',
    href: '/dashboard/practice',
    icon: CheckSquare,
    match: (p: string) =>
      p.startsWith('/dashboard/practice') ||
      p.startsWith('/dashboard/topic-wise-mcq') ||
      p.startsWith('/dashboard/mistakes') ||
      p.startsWith('/dashboard/q-and-a'),
  },
  {
    label: 'Tests',
    href: '/dashboard/tests',
    icon: ClipboardList,
    match: (p: string) =>
      p.startsWith('/dashboard/tests') ||
      p.startsWith('/dashboard/daily-test') ||
      p.startsWith('/dashboard/weekly-test') ||
      p.startsWith('/dashboard/mock-test') ||
      p.startsWith('/dashboard/live-mock-test') ||
      p.startsWith('/dashboard/history'),
  },
  {
    label: 'Progress',
    href: '/dashboard/performance',
    icon: TrendingUp,
    match: (p: string) =>
      p.startsWith('/dashboard/performance') ||
      p.startsWith('/dashboard/leaderboard') ||
      p.startsWith('/dashboard/study-planner'),
  },
  {
    label: 'Bookstore',
    href: '/bookstore',
    icon: BookOpen,
    match: (p: string) => p.startsWith('/bookstore') || p.startsWith('/dashboard/orders'),
  },
  {
    label: 'Profile',
    href: '/dashboard/profile',
    icon: UserIcon,
    match: (p: string) =>
      p.startsWith('/dashboard/profile') ||
      p.startsWith('/dashboard/upgrade') ||
      p.startsWith('/dashboard/feedback'),
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const { userData, isAdmin, hasGivenFeedback, onlineUsers } = useDashboard();
  const { setOpenMobile } = useSidebar();
  const [isLogoutAlertOpen, setIsLogoutAlertOpen] = useState(false);

  const handleLogout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await signOut(auth);
      router.push('/');
    } catch (error: any) {
      toast({ title: 'Logout Failed', description: error.message, variant: 'destructive' });
    }
  }, [router, toast]);

  const membership = getMembershipSummary(userData as any, userData?.examCategory);
  const isPro = membership.hasTestSeriesAccess;
  const validUntil = membership.validUntil;

  const uniqueOnlineUsers = useMemo(() => {
    return Array.from(new Map(onlineUsers.map((u) => [u.uid, u])).values());
  }, [onlineUsers]);

  const onLinkClick = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon" className="border-r border-slate-200 bg-white">
      <SidebarHeader className="border-b border-slate-100 p-4">
        <Link href="/dashboard" className="flex items-center gap-3" onClick={onLinkClick}>
          <Logo height={36} width={132} />
        </Link>

        {userData && (
          <div className="mt-3 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-xs space-y-1 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Examination</span>
              <span className="font-bold text-[#0F172A]">{userData.examCategory || 'MTS'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Membership</span>
              <span
                className={
                  membership.tier === 'premium'
                    ? 'font-bold text-amber-800 text-right'
                    : membership.tier === 'pro'
                    ? 'font-bold text-[#15803D] text-right'
                    : membership.tier === 'expired'
                    ? 'font-bold text-[#D62927] text-right'
                    : 'font-semibold text-slate-700 text-right'
                }
              >
                {membership.shortLabel}
              </span>
            </div>
            {validUntil && (
              <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-500">
                <span>{membership.isExpired ? 'Expired' : 'Valid until'}</span>
                <span>{formatReadableDate(validUntil)}</span>
              </div>
            )}
          </div>
        )}
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-3">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.label}
                      className={
                        active
                          ? 'min-h-[44px] bg-[#FCE8E9] text-[#D62927] font-semibold hover:bg-[#FCE8E9] hover:text-[#D62927]'
                          : 'min-h-[44px] text-slate-700 hover:bg-slate-100'
                      }
                    >
                      <Link href={item.href} onClick={onLinkClick}>
                        <Icon className="h-5 w-5" />
                        <span className="text-[15px]">{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              {userData && !isPro && (
                <SidebarMenuItem className="pt-2">
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === '/dashboard/upgrade'}
                    tooltip="Upgrade Plan"
                    className="min-h-[44px] bg-[#D62927] text-white hover:bg-[#b8201e] hover:text-white font-semibold"
                  >
                    <Link href="/dashboard/upgrade" onClick={onLinkClick}>
                      <Crown className="h-5 w-5 text-[#E8B529]" />
                      <span>Upgrade Plan</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isAdmin && (
          <SidebarGroup>
            <SidebarSeparator className="my-2" />
            <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-3">
              Admin
            </SidebarGroupLabel>
            <SidebarMenu className="space-y-1">
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname.startsWith('/dashboard/admin')}
                  tooltip="Admin Panel"
                  className="min-h-[44px]"
                >
                  <Link href="/dashboard/admin" onClick={onLinkClick}>
                    <Shield className="h-5 w-5" />
                    <span>Admin Panel</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <Dialog>
                  <DialogTrigger asChild>
                    <SidebarMenuButton tooltip="Online Users" className="min-h-[44px]">
                      <Users className="h-5 w-5" />
                      <span>Online ({uniqueOnlineUsers.length})</span>
                    </SidebarMenuButton>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Online Users ({uniqueOnlineUsers.length})</DialogTitle>
                    </DialogHeader>
                    <ScrollArea className="h-72">
                      <Table>
                        <TableBody>
                          {uniqueOnlineUsers.length > 0 ? (
                            uniqueOnlineUsers.map((u) => (
                              <TableRow key={u.uid}>
                                <TableCell>{u.name}</TableCell>
                                <TableCell>{u.email}</TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell className="text-center">No users online.</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </DialogContent>
                </Dialog>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-slate-100 p-2">
        <SidebarMenuButton
          onClick={() => (hasGivenFeedback ? handleLogout() : setIsLogoutAlertOpen(true))}
          className="min-h-[44px] text-slate-700 hover:bg-slate-100"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </SidebarMenuButton>

        <AlertDialog open={isLogoutAlertOpen} onOpenChange={setIsLogoutAlertOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Log out of Anjalkaran Academy?</AlertDialogTitle>
              <AlertDialogDescription>
                Your learning progress and exam history are saved automatically.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="sm:justify-between">
              <Button
                variant="outline"
                onClick={() => {
                  setIsLogoutAlertOpen(false);
                  router.push('/dashboard/feedback');
                }}
              >
                Give Feedback
              </Button>
              <div className="flex gap-2">
                <AlertDialogCancel>Stay</AlertDialogCancel>
                <AlertDialogAction onClick={handleLogout} className="bg-[#D62927] hover:bg-[#b8201e]">
                  Log Out
                </AlertDialogAction>
              </div>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div className="px-3 py-2 text-[11px] text-slate-500 group-data-[collapsible=icon]:hidden">
          &copy; {new Date().getFullYear()} Anjalkaran Academy
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
