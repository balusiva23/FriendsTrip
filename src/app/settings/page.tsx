"use client";

import React, { useState, useSyncExternalStore } from "react";
import { BellRing, Moon, ShieldCheck, Smartphone, Sun } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { usePwaInstall } from "@/components/layout/PwaRegistrar";
import { AppShell } from "@/components/layout/AppShell";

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

const subscribeNoop = () => () => {};
const getNotifPermissionSnapshot = () =>
  typeof Notification !== "undefined" ? Notification.permission : "unsupported";
const getServerNotifSnapshot = () => "default";

export default function SettingsPage() {
  const { isConfigured, logout } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();
  const darkMode = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const initialNotifPermission = useSyncExternalStore(
    subscribeNoop,
    getNotifPermissionSnapshot,
    getServerNotifSnapshot
  );
  const [overrideNotifPerm, setOverrideNotifPerm] = useState<string | null>(null);
  const notifPermission = overrideNotifPerm ?? initialNotifPermission;

  const toggleTheme = () => {
    const next = !darkMode;
    window.localStorage.setItem("friendstrip-theme", next ? "dark" : "light");
    if (next) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    window.dispatchEvent(new Event("friendstrip-theme-change"));
    toast.success(next ? "Dark mode enabled" : "Light mode enabled");
  };

  const requestBrowserNotifications = async () => {
    if (typeof Notification === "undefined") {
      toast.error("Browser notifications are not supported on this device.");
      return;
    }
    const result = await Notification.requestPermission();
    setOverrideNotifPerm(result);
    if (result === "granted") {
      toast.success("Browser notifications enabled!");
    } else {
      toast.info("Browser notification permission is not granted.");
    }
  };

  return (
    <AppShell title="Settings" subtitle="Appearance, notifications, and free-tier architecture.">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            {darkMode ? (
              <Moon className="h-5 w-5 text-blue-500" />
            ) : (
              <Sun className="h-5 w-5 text-amber-500" />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Appearance
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between clean light mode and dark mode.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {darkMode ? "Use Light Mode" : "Use Dark Mode"}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <BellRing className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Browser Notifications
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current status: <strong className="capitalize">{notifPermission}</strong>.
                Works while the browser tab is open (no paid push server needed).
              </p>
            </div>
          </div>
          {notifPermission !== "granted" && notifPermission !== "unsupported" ? (
            <button
              type="button"
              onClick={requestBrowserNotifications}
              className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              Enable
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <Smartphone className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Install as Mobile / Desktop App (PWA)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Android Chrome: tap <strong>Install</strong> (or browser menu → Install app).
                iPhone Safari: tap <strong>Share → Add to Home Screen</strong>.
              </p>
            </div>
          </div>
          {canInstall ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await promptInstall();
                if (ok) toast.success("FriendsTrip installed!");
              }}
              className="shrink-0 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              Install App
            </button>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Firebase Spark Free-Tier Status
              </h3>
              <p>
                Backend connection:{" "}
                <strong>{isConfigured ? "Connected" : "Not configured yet"}</strong>
              </p>
              <p>
                FriendsTrip is built for the strictly ₹0 Firebase Spark plan using Google
                Authentication and Cloud Firestore without activating paid billing.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => logout()}
            className="rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-300"
          >
            Sign out of Google
          </button>
        </div>
      </div>
    </AppShell>
  );
}
