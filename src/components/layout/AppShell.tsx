"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Compass,
  Download,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  PlusCircle,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/hooks/useNotifications";
import { usePwaInstall } from "@/components/layout/PwaRegistrar";
import { LoadingState, UserAvatar } from "@/components/ui/StateViews";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const subscribeTheme = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener("friendstrip-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("friendstrip-theme-change", callback);
  };
};
const getThemeSnapshot = () =>
  typeof window !== "undefined" &&
  window.localStorage.getItem("friendstrip-theme") === "dark";
const getServerThemeSnapshot = () => false;

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { userProfile, loading, logout } = useAuth();
  const { notifications, unreadCount } = useNotifications(userProfile?.uid);
  const { canInstall, promptInstall } = usePwaInstall();
  const seenNotifIdsRef = useRef<Set<string> | null>(null);
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    if (!userProfile) {
      seenNotifIdsRef.current = null;
      return;
    }
    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = new Set(notifications.map((n) => n.id));
      return;
    }

    for (const item of notifications) {
      if (!seenNotifIdsRef.current.has(item.id)) {
        seenNotifIdsRef.current.add(item.id);
        if (!item.isRead) {
          toast.info(item.title, { description: item.body });
          if (
            typeof Notification !== "undefined" &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(item.title, { body: item.body });
            } catch {
              // Ignore browser notification errors in restricted contexts
            }
          }
        }
      }
    }
  }, [notifications, userProfile]);

  useEffect(() => {
    if (!loading && !userProfile) {
      const nextUrl = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${nextUrl}`);
    }
  }, [loading, userProfile, pathname, router]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = !isDark;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("friendstrip-theme", next ? "dark" : "light");
      window.dispatchEvent(new Event("friendstrip-theme-change"));
    }
  };

  if (loading || !userProfile) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md">
          <LoadingState message="Checking your session..." />
        </div>
      </div>
    );
  }

  const navItems: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/trips", label: "My Trips", icon: MapPin },
    { href: "/trips/create", label: "Create Trip", icon: PlusCircle },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadCount,
    },
    { href: "/profile", label: "Profile", icon: User },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const mobileNavItems = navItems.slice(0, 5);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Signed out");
      router.replace("/login");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to sign out");
    }
  };

  const isActive = (href: string) => {
    if (href === "/trips") {
      return pathname === "/trips" || (pathname.startsWith("/trips/") && pathname !== "/trips/create");
    }
    return pathname === href;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-5 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900 text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              FriendsTrip
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Plan Together. Travel Together.
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-blue-900 text-white shadow-sm dark:bg-blue-600"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <UserAvatar
              name={userProfile.displayName}
              photoURL={userProfile.photoURL}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {userProfile.displayName}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {userProfile.email}
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              title="Toggle light/dark theme"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? "Light" : "Dark"}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
          {canInstall ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await promptInstall();
                if (ok) toast.success("FriendsTrip installed!");
              }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          ) : null}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-900 text-white">
              <Compass className="h-4 w-4" />
            </div>
            <span className="text-base font-bold text-slate-900 dark:text-white">
              FriendsTrip
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            {canInstall ? (
              <button
                type="button"
                onClick={async () => {
                  const ok = await promptInstall();
                  if (ok) toast.success("FriendsTrip installed!");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:bg-blue-600"
              >
                <Download className="h-3.5 w-3.5" />
                Install
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </button>
            <Link
              href="/notifications"
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600" />
              ) : null}
            </Link>
            <Link href="/settings" className="rounded-lg p-2 text-slate-600 dark:text-slate-300">
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
          </div>

          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium ${
                active
                  ? "text-blue-800 dark:text-blue-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
