"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, PlusCircle, Ticket, Upload, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTrips } from "@/hooks/useTrips";
import { joinTripWithInvite, lookupInviteByCode, restoreTripFromBackup } from "@/lib/firestore";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { parseAndValidateTripBackup } from "@/utils/backup";
import { formatCurrency } from "@/utils/currency";
import { formatDisplayDate, getTripCountdown } from "@/utils/dates";
import type { TripInvite } from "@/types";

type TripFilter = "all" | "upcoming" | "ongoing" | "completed";

function TripsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const joinFromUrl = searchParams.get("join") || "";

  const { userProfile } = useAuth();
  const { trips, loading, error } = useTrips(userProfile?.uid);

  const [filter, setFilter] = useState<TripFilter>("all");
  const [inviteCode, setInviteCode] = useState(joinFromUrl.toUpperCase());
  const [invitePreview, setInvitePreview] = useState<TripInvite | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [joining, setJoining] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!joinFromUrl || !userProfile) return;
    let cancelled = false;
    lookupInviteByCode(joinFromUrl)
      .then((inv) => {
        if (!cancelled) {
          setInvitePreview(inv);
          setLookingUp(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInvitePreview(null);
          setLookingUp(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [joinFromUrl, userProfile]);

  const filteredTrips = useMemo(() => {
    if (filter === "all") return trips;
    return trips.filter(
      (trip) => getTripCountdown(trip.startDate, trip.endDate).status === filter
    );
  }, [trips, filter]);

  const handleLookupOrJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !inviteCode.trim()) return;

    setJoining(true);
    try {
      const result = await joinTripWithInvite(inviteCode, userProfile);
      toast.success(
        result.alreadyMember
          ? "You are already a member of this trip."
          : "Welcome! You joined the trip."
      );
      router.push(`/trips/${result.tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not join trip.");
    } finally {
      setJoining(false);
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userProfile) return;

    const text = await file.text();
    const parsed = parseAndValidateTripBackup(text);
    if (!parsed.valid) {
      toast.error(parsed.error);
      return;
    }

    const ok = window.confirm(
      `Restore "${parsed.data.trip.name}" as a new private trip (${parsed.data.expenses.length} expenses, ${parsed.data.contributions.length} contributions)?`
    );
    if (!ok) return;

    setRestoring(true);
    try {
      const { tripId } = await restoreTripFromBackup(parsed.data, userProfile);
      toast.success("Backup restored!");
      router.push(`/trips/${tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore backup.");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <AppShell
      title="My Trips"
      subtitle="All private trips you created or joined with friends."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={restoring}
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" />
            {restoring ? "Restoring..." : "Restore Backup"}
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreBackup}
            className="hidden"
          />
          <Link
            href="/trips/create"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Create Trip
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Join a trip card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex-1">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Ticket className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                Join a Friend&apos;s Trip
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Paste the 8-character invitation code shared by your trip admin.
              </p>
              {lookingUp ? (
                <p className="mt-2 text-xs text-blue-600">Checking invitation link...</p>
              ) : invitePreview ? (
                <p className="mt-2 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200">
                  Invited to <strong>{invitePreview.tripName}</strong> ({invitePreview.destination} •{" "}
                  {formatDisplayDate(invitePreview.startDate)})
                </p>
              ) : null}
            </div>

            <form onSubmit={handleLookupOrJoin} className="flex w-full gap-2 md:w-auto">
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white md:w-48"
              />
              <button
                type="submit"
                disabled={joining || !inviteCode.trim()}
                className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
              >
                {joining ? "Joining..." : "Join Trip"}
              </button>
            </form>
          </div>
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap gap-2">
          {(["all", "upcoming", "ongoing", "completed"] as TripFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize transition ${
                filter === key
                  ? "bg-blue-900 text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState message="Loading your trips..." />
        ) : error ? (
          <ErrorState message={error} />
        ) : filteredTrips.length === 0 ? (
          <EmptyState
            title={filter === "all" ? "No trips found" : `No ${filter} trips`}
            description={
              filter === "all"
                ? "Create a new trip or join one using an invite code."
                : "Switch the filter above or create a new trip."
            }
            action={
              <Link
                href="/trips/create"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
              >
                <PlusCircle className="h-4 w-4" />
                Create Trip
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTrips.map((trip) => {
              const countdown = getTripCountdown(trip.startDate, trip.endDate);
              return (
                <Link
                  key={trip.id}
                  href={`/trips/${trip.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {countdown.label}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Users className="h-3.5 w-3.5" />
                        {trip.memberCount || trip.memberIds.length}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-blue-800 dark:text-white dark:group-hover:text-blue-400">
                      {trip.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5" />
                      {trip.destination}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {formatDisplayDate(trip.startDate)} → {formatDisplayDate(trip.endDate)}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                      <Wallet className="h-3.5 w-3.5" />
                      Estimated Budget
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(trip.estimatedBudgetPaise, trip.currency)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function TripsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState message="Loading trips..." />
        </div>
      }
    >
      <TripsPageInner />
    </Suspense>
  );
}
