"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  Compass,
  Megaphone,
  PlusCircle,
  ReceiptIndianRupee,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTrips } from "@/hooks/useTrips";
import { useNotifications } from "@/hooks/useNotifications";
import {
  acceptEmailInvite,
  joinTripWithInvite,
  subscribeToMyPendingEmailInvites,
  subscribeToTripAnnouncements,
  subscribeToTripExpenses,
} from "@/lib/firestore";
import { AppShell } from "@/components/layout/AppShell";
import { TripCountdownCard } from "@/components/trips/TripCountdownCard";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  UserAvatar,
} from "@/components/ui/StateViews";
import { formatCurrency } from "@/utils/currency";
import { formatDisplayDate, getTripCountdown } from "@/utils/dates";
import { computeTotalSpentPaise } from "@/utils/finance";
import type { Announcement, EmailTripInvite, Expense } from "@/types";

export default function DashboardPage() {
  const router = useRouter();
  const { userProfile } = useAuth();
  const { trips, loading, error } = useTrips(userProfile?.uid);
  const { notifications, unreadCount } = useNotifications(userProfile?.uid);

  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<EmailTripInvite[]>([]);
  const [expensesByTrip, setExpensesByTrip] = useState<Record<string, Expense[]>>({});
  const [announcementsByTrip, setAnnouncementsByTrip] = useState<
    Record<string, Announcement[]>
  >({});

  useEffect(() => {
    if (!userProfile?.email) return;
    return subscribeToMyPendingEmailInvites(userProfile.email, setPendingInvites);
  }, [userProfile?.email]);

  useEffect(() => {
    if (trips.length === 0) {
      return;
    }

    const unsubscribers: Array<() => void> = [];
    for (const trip of trips) {
      unsubscribers.push(
        subscribeToTripExpenses(trip.id, (items) => {
          setExpensesByTrip((prev) => ({ ...prev, [trip.id]: items }));
        })
      );
      unsubscribers.push(
        subscribeToTripAnnouncements(trip.id, (items) => {
          setAnnouncementsByTrip((prev) => ({ ...prev, [trip.id]: items }));
        })
      );
    }

    return () => {
      for (const unsub of unsubscribers) unsub();
    };
  }, [trips]);

  const stats = useMemo(() => {
    let upcoming = 0;
    let ongoing = 0;
    let completed = 0;
    let totalBudgetPaise = 0;
    let totalSpentPaise = 0;

    for (const trip of trips) {
      const countdown = getTripCountdown(trip.startDate, trip.endDate);
      if (countdown.status === "upcoming") upcoming += 1;
      else if (countdown.status === "ongoing") ongoing += 1;
      else completed += 1;

      totalBudgetPaise += trip.estimatedBudgetPaise || 0;
      const tripExpenses = expensesByTrip[trip.id] || [];
      totalSpentPaise += computeTotalSpentPaise(tripExpenses);
    }

    return {
      totalTrips: trips.length,
      upcoming,
      ongoing,
      completed,
      totalBudgetPaise,
      totalSpentPaise,
      remainingBudgetPaise: totalBudgetPaise - totalSpentPaise,
    };
  }, [trips, expensesByTrip]);

  const featuredTrip = useMemo(() => {
    if (trips.length === 0) return null;
    const ongoingOrUpcoming = trips.find((t) => {
      const s = getTripCountdown(t.startDate, t.endDate).status;
      return s === "ongoing" || s === "upcoming";
    });
    return ongoingOrUpcoming ?? trips[trips.length - 1];
  }, [trips]);

  const recentExpenses = useMemo(() => {
    const all: Array<Expense & { tripName: string; currency: typeof trips[number]["currency"] }> =
      [];
    for (const trip of trips) {
      const list = expensesByTrip[trip.id] || [];
      for (const exp of list) {
        if (!exp.isSettlement) {
          all.push({ ...exp, tripName: trip.name, currency: trip.currency });
        }
      }
    }
    return all
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);
  }, [trips, expensesByTrip]);

  const recentAnnouncements = useMemo(() => {
    const all: Array<Announcement & { tripName: string }> = [];
    for (const trip of trips) {
      const list = announcementsByTrip[trip.id] || [];
      for (const ann of list) {
        all.push({ ...ann, tripName: trip.name });
      }
    }
    return all
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }, [trips, announcementsByTrip]);

  const handleJoinTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !inviteCode.trim()) return;
    setJoining(true);
    try {
      const res = await joinTripWithInvite(inviteCode, userProfile);
      toast.success(
        res.alreadyMember ? "You are already a member of this trip." : "Joined trip!"
      );
      setInviteCode("");
      router.push(`/trips/${res.tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not join trip.");
    } finally {
      setJoining(false);
    }
  };

  const displayCurrency = userProfile?.preferredCurrency || "INR";

  return (
    <AppShell
      title={`Welcome back, ${userProfile?.displayName?.split(" ")[0] || "Friend"}`}
      subtitle="Plan Together. Travel Together."
      actions={
        <Link
          href="/trips/create"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <PlusCircle className="h-4 w-4" />
          Create Trip
        </Link>
      }
    >
      <div className="space-y-6">
        {pendingInvites.length > 0 && userProfile ? (
          <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/50">
            <p className="text-xs font-bold uppercase tracking-wide text-blue-900 dark:text-blue-200">
              Trip Invitations Waiting For You ({pendingInvites.length})
            </p>
            <div className="mt-2 space-y-2">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-2 rounded-xl bg-white p-3 sm:flex-row sm:items-center sm:justify-between dark:bg-slate-900"
                >
                  <div className="text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {inv.tripName} ({inv.destination})
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      Invited by {inv.invitedByName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await acceptEmailInvite(inv, userProfile);
                      toast.success(`Joined ${inv.tripName}!`);
                      router.push(`/trips/${res.tripId}`);
                    }}
                    className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                  >
                    Accept & Join Trip
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Top Profile + Quick Join */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <UserAvatar
              name={userProfile?.displayName || "Friend"}
              photoURL={userProfile?.photoURL}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Signed in with Google
              </p>
              <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                {userProfile?.displayName}
              </h2>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                {userProfile?.email}
              </p>
            </div>
            <Link
              href="/profile"
              className="hidden rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
            >
              Edit Profile
            </Link>
          </div>

          <form
            onSubmit={handleJoinTrip}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <label
              htmlFor="dashboard-invite-code"
              className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"
            >
              <Ticket className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Have a trip invite code?
            </label>
            <div className="mt-3 flex gap-2">
              <input
                id="dashboard-invite-code"
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="e.g. A7K9M2QP"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-mono uppercase tracking-wider text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={joining || !inviteCode.trim()}
                className="rounded-xl bg-blue-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
              >
                {joining ? "Joining..." : "Join"}
              </button>
            </div>
          </form>
        </div>

        {/* Featured Trip Countdown */}
        {featuredTrip ? (
          <Link href={`/trips/${featuredTrip.id}`} className="block transition hover:opacity-95">
            <TripCountdownCard
              trip={featuredTrip}
              totalSpentPaise={computeTotalSpentPaise(expensesByTrip[featuredTrip.id] || [])}
            />
          </Link>
        ) : null}

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">My Trips</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {stats.totalTrips}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Upcoming</p>
            <p className="mt-2 text-2xl font-bold text-blue-700 dark:text-blue-400">
              {stats.upcoming + stats.ongoing}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {stats.completed}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Budget</p>
            <p className="mt-2 truncate text-lg font-bold text-slate-900 dark:text-white">
              {formatCurrency(stats.totalBudgetPaise, displayCurrency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Expenses</p>
            <p className="mt-2 truncate text-lg font-bold text-amber-600 dark:text-amber-400">
              {formatCurrency(stats.totalSpentPaise, displayCurrency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining</p>
            <p
              className={`mt-2 truncate text-lg font-bold ${
                stats.remainingBudgetPaise < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {formatCurrency(stats.remainingBudgetPaise, displayCurrency)}
            </p>
          </div>
        </div>

        {/* Trips Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Compass className="h-5 w-5 text-blue-700 dark:text-blue-400" />
              My Trips
            </h2>
            <Link
              href="/trips"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <LoadingState message="Loading your trips..." />
          ) : error ? (
            <ErrorState message={error} />
          ) : trips.length === 0 ? (
            <EmptyState
              title="No trips yet"
              description="Create your first group trip or enter an invitation code from a friend to get started."
              action={
                <Link
                  href="/trips/create"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                >
                  <PlusCircle className="h-4 w-4" />
                  Create Your First Trip
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trips.slice(0, 6).map((trip) => {
                const countdown = getTripCountdown(trip.startDate, trip.endDate);
                const spent = computeTotalSpentPaise(expensesByTrip[trip.id] || []);
                return (
                  <Link
                    key={trip.id}
                    href={`/trips/${trip.id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {countdown.label}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Users className="h-3.5 w-3.5" />
                          {trip.memberCount || trip.memberIds.length}
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-blue-800 dark:text-white dark:group-hover:text-blue-400">
                        {trip.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {trip.destination} • {formatDisplayDate(trip.startDate)}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                      <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Wallet className="h-3.5 w-3.5" />
                        Budget: {formatCurrency(trip.estimatedBudgetPaise, trip.currency)}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-200">
                        Spent: {formatCurrency(spent, trip.currency)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom 3-column summary: Recent Transactions, Announcements, Notifications */}
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Recent Transactions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ReceiptIndianRupee className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Recent Transactions
            </h3>
            {recentExpenses.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No expenses recorded yet. Open a trip to start adding expenses.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => (
                  <li key={exp.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                        {exp.title}
                      </p>
                      <p className="truncate text-slate-500 dark:text-slate-400">
                        {exp.tripName} • {exp.paidByName}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-slate-900 dark:text-white">
                      {formatCurrency(exp.amountPaise, exp.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Important Announcements */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Megaphone className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Important Announcements
            </h3>
            {recentAnnouncements.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No trip announcements posted yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {recentAnnouncements.map((ann) => (
                  <li
                    key={ann.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">{ann.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-slate-500 dark:text-slate-400">
                      {ann.tripName} — {ann.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent Notifications */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Bell className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
              </h3>
              <Link
                href="/notifications"
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                See all
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CalendarCheck className="h-4 w-4" />
                You&apos;re all caught up!
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {notifications.slice(0, 4).map((notif) => (
                  <li
                    key={notif.id}
                    className={`rounded-xl p-2.5 text-xs ${
                      notif.isRead
                        ? "bg-slate-50 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400"
                        : "bg-blue-50 text-slate-900 dark:bg-blue-950/60 dark:text-slate-100"
                    }`}
                  >
                    <p className="font-semibold">{notif.title}</p>
                    <p className="mt-0.5 opacity-80">{notif.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
