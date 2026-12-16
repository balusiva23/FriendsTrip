"use client";

import React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/hooks/useNotifications";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";

export default function NotificationsPage() {
  const { userProfile } = useAuth();
  const { notifications, unreadCount, loading, error, markRead, markAllRead } =
    useNotifications(userProfile?.uid);

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      toast.success("All notifications marked as read.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update notifications.");
    }
  };

  return (
    <AppShell
      title="Notifications"
      subtitle="Trip joins, updates, reminders, and messages."
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <CheckCheck className="h-4 w-4 text-blue-700" />
            Mark all read ({unreadCount})
          </button>
        ) : null
      }
    >
      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="When friends join your trips or post updates and expenses, alerts will appear here."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between ${
                item.isRead
                  ? "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                  : "border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!item.isRead ? (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  ) : null}
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {item.body}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {item.link ? (
                  <Link
                    href={item.link}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Open
                  </Link>
                ) : null}
                {!item.isRead ? (
                  <button
                    type="button"
                    onClick={() => markRead(item.id)}
                    className="rounded-xl bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
