"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  FileText,
  HandCoins,
  LayoutGrid,
  MessageSquare,
  ReceiptIndianRupee,
  StickyNote,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTripData } from "@/hooks/useTripData";
import { subscribeToTripMessages } from "@/lib/firestore";
import { AppShell } from "@/components/layout/AppShell";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import type { Announcement, ChatMessage, Expense, Trip, TripMember, TripRole } from "@/types";

export interface TripRenderProps {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  announcements: Announcement[];
  myMember: TripMember;
  myRole: TripRole;
  isPrimaryAdmin: boolean;
  isTripAdmin: boolean;
}

const subscribeChatRead = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("friendstrip-chat-read", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("friendstrip-chat-read", cb);
  };
};

const getServerChatReadSnapshot = () => "";

function TripShellInner({
  subtitle,
  actions,
  children,
}: {
  subtitle?: string;
  actions?: React.ReactNode;
  children: (ctx: TripRenderProps) => React.ReactNode;
}) {
  const params = useParams<{ tripId: string }>();
  const pathname = usePathname();
  const tripId = params?.tripId ?? "";
  const { userProfile } = useAuth();
  const {
    trip,
    members,
    expenses,
    announcements,
    myMember,
    myRole,
    isPrimaryAdmin,
    isTripAdmin,
    loading,
    error,
  } = useTripData(tripId, userProfile?.uid);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const myUid = myMember?.uid;
  const storageKey =
    tripId && myUid ? `friendstrip-chat-read-${tripId}-${myUid}` : "";

  const getChatReadSnapshot = useCallback(
    () => (storageKey ? window.localStorage.getItem(storageKey) || "" : ""),
    [storageKey]
  );

  const chatReadAt = useSyncExternalStore(
    subscribeChatRead,
    getChatReadSnapshot,
    getServerChatReadSnapshot
  );

  useEffect(() => {
    if (!tripId || !myUid) return;
    const unsub = subscribeToTripMessages(tripId, setChatMessages);
    return () => unsub();
  }, [tripId, myUid]);

  const unreadChatCount = useMemo(() => {
    if (pathname === `/trips/${tripId}/chat` || !myMember) return 0;
    return chatMessages.filter(
      (m) =>
        m.senderId !== myMember.uid &&
        !m.isDeleted &&
        (!chatReadAt || m.createdAt > chatReadAt)
    ).length;
  }, [chatMessages, chatReadAt, myMember, pathname, tripId]);

  const unreadUpdatesCount = useMemo(() => {
    if (!myMember) return 0;
    return announcements.filter((a) => !a.readBy?.includes(myMember.uid)).length;
  }, [announcements, myMember]);

  const tabs = [
    { href: `/trips/${tripId}`, label: "Overview", icon: LayoutGrid, badge: 0 },
    { href: `/trips/${tripId}/expenses`, label: "Expenses", icon: ReceiptIndianRupee, badge: 0 },
    { href: `/trips/${tripId}/contributions`, label: "Contributions", icon: HandCoins, badge: 0 },
    { href: `/trips/${tripId}/chat`, label: "Chat", icon: MessageSquare, badge: unreadChatCount },
    { href: `/trips/${tripId}/updates`, label: "Updates", icon: BellRing, badge: unreadUpdatesCount },
    { href: `/trips/${tripId}/documents`, label: "Documents", icon: FileText, badge: 0 },
    { href: `/trips/${tripId}/notes`, label: "Notes & Calc", icon: StickyNote, badge: 0 },
    { href: `/trips/${tripId}/members`, label: "Members", icon: Users, badge: 0 },
  ];

  return (
    <AppShell
      title={trip?.name || "Trip Workspace"}
      subtitle={subtitle || (trip ? `${trip.destination} • ${trip.currency}` : "Private group trip")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/trips"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Trips
          </Link>
          {actions}
        </div>
      }
    >
      {/* Trip sub-navigation */}
      {trip && myMember ? (
        <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-blue-900 text-white shadow-sm dark:bg-blue-600"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.badge > 0 ? (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : null}

      {loading ? (
        <LoadingState message="Loading trip workspace..." />
      ) : error ? (
        <ErrorState
          title="Unable to access this trip"
          message={error}
          action={
            <Link
              href="/trips"
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              Back to My Trips
            </Link>
          }
        />
      ) : !trip || !myMember || !myRole ? (
        <ErrorState
          title="Trip not found or access restricted"
          message="This private trip either does not exist or you have not been invited yet. Ask the trip admin for an invitation code."
          action={
            <Link
              href="/trips"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Go to My Trips
            </Link>
          }
        />
      ) : (
        children({
          trip,
          members,
          expenses,
          announcements,
          myMember,
          myRole,
          isPrimaryAdmin,
          isTripAdmin,
        })
      )}
    </AppShell>
  );
}

export function TripShell(props: {
  subtitle?: string;
  actions?: React.ReactNode;
  children: (ctx: TripRenderProps) => React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState message="Loading trip workspace..." />
        </div>
      }
    >
      <TripShellInner {...props} />
    </Suspense>
  );
}
