"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Command } from "cmdk";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  Award,
  Wallet,
  CalendarClock,
  Megaphone,
  BarChart3,
  Settings,
  Bell,
  Search,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  BookOpen,
  UserCircle,
  CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import type { Role } from "@dhasara/shared";
import { getDashboardPathForRole } from "@dhasara/shared";
import { api } from "@/lib/api";
import { useUiStore, type SessionUser } from "@/stores/ui-store";
import { cn, formatDateTime, getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/ui/states";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  ADMIN: [
    { label: "Dashboard", href: "/admin", icon: <LayoutDashboard className="h-4.5 w-4.5" /> },
    { label: "Students", href: "/admin/students", icon: <GraduationCap className="h-4.5 w-4.5" /> },
    { label: "Teachers", href: "/admin/teachers", icon: <Users className="h-4.5 w-4.5" /> },
    { label: "Academics", href: "/admin/academics", icon: <Building2 className="h-4.5 w-4.5" /> },
    { label: "Attendance", href: "/admin/attendance", icon: <ClipboardCheck className="h-4.5 w-4.5" /> },
    { label: "Exams", href: "/admin/exams", icon: <FileSpreadsheet className="h-4.5 w-4.5" /> },
    { label: "Results", href: "/admin/results", icon: <Award className="h-4.5 w-4.5" /> },
    { label: "Fees & Payments", href: "/admin/fees", icon: <Wallet className="h-4.5 w-4.5" /> },
    { label: "Timetable", href: "/admin/timetable", icon: <CalendarClock className="h-4.5 w-4.5" /> },
    { label: "Announcements", href: "/admin/announcements", icon: <Megaphone className="h-4.5 w-4.5" /> },
    { label: "Analytics", href: "/admin/reports", icon: <BarChart3 className="h-4.5 w-4.5" /> },
    { label: "Settings", href: "/admin/settings", icon: <Settings className="h-4.5 w-4.5" /> },
  ],
  TEACHER: [
    { label: "Dashboard", href: "/teacher", icon: <LayoutDashboard className="h-4.5 w-4.5" /> },
    { label: "My Classes", href: "/teacher/classes", icon: <BookOpen className="h-4.5 w-4.5" /> },
    { label: "My Students", href: "/teacher/students", icon: <GraduationCap className="h-4.5 w-4.5" /> },
    { label: "Attendance", href: "/teacher/attendance", icon: <ClipboardCheck className="h-4.5 w-4.5" /> },
    { label: "Exams", href: "/teacher/exams", icon: <FileSpreadsheet className="h-4.5 w-4.5" /> },
    { label: "Marks Entry", href: "/teacher/marks", icon: <Award className="h-4.5 w-4.5" /> },
    { label: "Timetable", href: "/teacher/timetable", icon: <CalendarClock className="h-4.5 w-4.5" /> },
    { label: "Announcements", href: "/teacher/announcements", icon: <Megaphone className="h-4.5 w-4.5" /> },
    { label: "Profile & Settings", href: "/teacher/settings", icon: <Settings className="h-4.5 w-4.5" /> },
  ],
  STUDENT: [
    { label: "Dashboard", href: "/student", icon: <LayoutDashboard className="h-4.5 w-4.5" /> },
    { label: "My Profile", href: "/student/profile", icon: <UserCircle className="h-4.5 w-4.5" /> },
    { label: "Attendance", href: "/student/attendance", icon: <ClipboardCheck className="h-4.5 w-4.5" /> },
    { label: "Examinations", href: "/student/exams", icon: <FileSpreadsheet className="h-4.5 w-4.5" /> },
    { label: "Results", href: "/student/results", icon: <Award className="h-4.5 w-4.5" /> },
    { label: "Timetable", href: "/student/timetable", icon: <CalendarClock className="h-4.5 w-4.5" /> },
    { label: "Fees & Receipts", href: "/student/fees", icon: <Wallet className="h-4.5 w-4.5" /> },
    { label: "Announcements", href: "/student/announcements", icon: <Megaphone className="h-4.5 w-4.5" /> },
    { label: "Settings", href: "/student/settings", icon: <Settings className="h-4.5 w-4.5" /> },
  ],
};

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AppShell({
  requiredRole,
  children,
}: {
  requiredRole?: Role;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    setAuthSession,
    clearAuthSession,
  } = useUiStore();

  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  // Verify active server-side session
  const meQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const res = await api.get<{ user: SessionUser; csrfToken: string }>("/auth/me");
      setAuthSession(res.data.user, res.data.csrfToken);
      return res.data;
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  React.useEffect(() => {
    if (meQuery.isError) {
      clearAuthSession();
      router.replace("/login");
    }
  }, [meQuery.isError, router, clearAuthSession]);

  React.useEffect(() => {
    if (meQuery.data && requiredRole && meQuery.data.user.role !== requiredRole) {
      router.replace(getDashboardPathForRole(meQuery.data.user.role));
    }
  }, [meQuery.data, requiredRole, router]);

  // Ctrl+K / Cmd+K shortcut
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!useUiStore.getState().commandPaletteOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setCommandPaletteOpen]);

  // Close mobile menu on route change
  React.useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname, setMobileMenuOpen]);

  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await api.get<{ items: NotificationItem[]; unreadCount: number }>("/notifications");
      return res.data;
    },
    enabled: Boolean(meQuery.data),
    refetchInterval: 30 * 1000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.post("/notifications/mark-all-read"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications marked as read");
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.post("/auth/logout"),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      clearAuthSession();
      queryClient.removeQueries();
      toast.success("Signed out safely");
      window.location.href = "/login";
    },
    onError: async () => {
      await queryClient.cancelQueries();
      clearAuthSession();
      window.location.href = "/login";
    },
  });

  if (meQuery.isLoading || !meQuery.data) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 lg:p-10">
        <PageSkeleton />
      </div>
    );
  }

  const user = meQuery.data.user;
  if (requiredRole && user.role !== requiredRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6">
        <div className="max-w-sm text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[var(--primary)]" />
          <p className="mt-3 text-sm text-[var(--text-muted)]">Redirecting to your authorized portal...</p>
        </div>
      </div>
    );
  }

  const navItems = NAV_BY_ROLE[user.role];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const breadcrumbs = pathname
    .split("/")
    .filter(Boolean)
    .map((seg, i, arr) => ({
      label: seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      href: "/" + arr.slice(0, i + 1).join("/"),
      isLast: i === arr.length - 1,
    }));

  const renderSidebarLinks = (collapsed: boolean) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
      {navItems.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== `/${user.role.toLowerCase()}` && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
              active
                ? "bg-[var(--primary)] text-white shadow-sm"
                : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
              collapsed && "justify-center px-2",
            )}
          >
            <span className="shrink-0">{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] transition-[width] duration-200 lg:flex",
          sidebarCollapsed ? "w-[74px]" : "w-[252px]",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href={getDashboardPathForRole(user.role)} className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-[var(--text)]">DHASARA</p>
                <p className="truncate text-[10px] font-medium text-[var(--text-muted)]">Education. Simplified.</p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] lg:flex cursor-pointer"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>

        {renderSidebarLinks(sidebarCollapsed)}

        <div className="border-t border-[var(--border)] p-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-muted)] p-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text)]">{user.fullName}</p>
                <Badge variant="primary" className="mt-0.5 text-[10px]">{user.role}</Badge>
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]" title={user.fullName}>
                {getInitials(user.fullName)}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-[var(--border)] bg-[var(--sidebar)] shadow-2xl lg:hidden"
            >
              <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text)]">DHASARA</p>
                    <p className="text-[10px] text-[var(--text-muted)]">Education. Simplified.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarLinks(false)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs sm:flex">
              {breadcrumbs.map((b, i) => (
                <React.Fragment key={b.href}>
                  {i > 0 && <span className="text-[var(--text-muted)]">/</span>}
                  {b.isLast ? (
                    <span className="font-semibold text-[var(--text)]">{b.label}</span>
                  ) : (
                    <Link href={b.href} className="text-[var(--text-muted)] hover:text-[var(--text)]">
                      {b.label}
                    </Link>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Search / Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--primary)]/50 hover:text-[var(--text)] cursor-pointer"
              aria-label="Open quick search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search DHASARA...</span>
              <kbd className="hidden rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium md:inline">
                Ctrl+K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle dark or light theme"
            >
              {mounted && theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            {/* Notifications Bell */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="relative inline-flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl"
                >
                  <div className="flex items-center justify-between px-3 py-2">
                    <p className="text-sm font-semibold text-[var(--text)]">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllReadMutation.mutate()}
                        className="flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
                    {(notificationsQuery.data?.items ?? []).length === 0 ? (
                      <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                        You&apos;re all caught up!
                      </p>
                    ) : (
                      (notificationsQuery.data?.items ?? []).slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markReadMutation.mutate(n.id);
                            if (n.linkUrl) {
                              const target = n.linkUrl.startsWith("/announcements")
                                ? `/${user.role.toLowerCase()}/announcements`
                                : n.linkUrl;
                              router.push(target);
                            }
                          }}
                          className={cn(
                            "flex w-full flex-col gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-muted)] cursor-pointer",
                            !n.isRead && "bg-[var(--primary-soft)]/50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text)] truncate">{n.title}</span>
                            {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />}
                          </div>
                          <p className="line-clamp-2 text-[11px] text-[var(--text-muted)]">{n.message}</p>
                          <span className="text-[10px] text-[var(--text-muted)]">{formatDateTime(n.createdAt)}</span>
                        </button>
                      ))
                    )}
                  </div>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            {/* Profile Dropdown */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="flex h-9.5 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-1.5 pr-3 text-left hover:bg-[var(--surface-muted)] cursor-pointer"
                  aria-label="Account menu"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]">
                    {getInitials(user.fullName)}
                  </div>
                  <span className="hidden max-w-[120px] truncate text-xs font-medium text-[var(--text)] md:inline">
                    {user.fullName}
                  </span>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-56 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
                >
                  <div className="border-b border-[var(--border)] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[var(--text)]">{user.fullName}</p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</p>
                  </div>
                  <DropdownMenu.Item asChild>
                    <Link
                      href={`/${user.role.toLowerCase()}/settings`}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[var(--text)] outline-none hover:bg-[var(--surface-muted)] cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5" /> Settings & Security
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => logoutMutation.mutate()}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-600 dark:text-rose-400 outline-none hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-6">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Ctrl+K Command Palette */}
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 pt-[14vh] backdrop-blur-[2px] px-4"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <Command label="Command Palette">
              <div className="flex items-center gap-2 border-b border-[var(--border)] px-4">
                <Search className="h-4 w-4 text-[var(--text-muted)]" />
                <Command.Input
                  autoFocus
                  placeholder="Jump to a module or action..."
                  className="h-12 w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(false)}
                  className="rounded px-1.5 py-0.5 text-[10px] border border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
                >
                  ESC
                </button>
              </div>
              <Command.List className="max-h-72 overflow-y-auto p-2">
                <Command.Empty className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No matching commands found.
                </Command.Empty>
                <Command.Group heading="Navigation" className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {navItems.map((item) => (
                    <Command.Item
                      key={item.href}
                      value={item.label}
                      onSelect={() => {
                        router.push(item.href);
                        setCommandPaletteOpen(false);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text)] aria-selected:bg-[var(--primary-soft)] aria-selected:text-[var(--primary)]"
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Preferences" className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Command.Item
                    value="Toggle Theme Dark Light Mode"
                    onSelect={() => {
                      setTheme(theme === "dark" ? "light" : "dark");
                      setCommandPaletteOpen(false);
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text)] aria-selected:bg-[var(--primary-soft)] aria-selected:text-[var(--primary)]"
                  >
                    {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    <span>Switch to {theme === "dark" ? "Light" : "Dark"} Mode</span>
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </div>
        </div>
      )}
    </div>
  );
}

