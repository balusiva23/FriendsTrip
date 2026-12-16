"use client";

import React from "react";
import { Calendar, Clock, MapPin, Users, Wallet } from "lucide-react";
import { formatCurrency } from "@/utils/currency";
import { formatDisplayDate, getTripCountdown } from "@/utils/dates";
import type { Trip } from "@/types";

export function TripCountdownCard({
  trip,
  totalSpentPaise = 0,
  memberCount,
}: {
  trip: Trip;
  totalSpentPaise?: number;
  memberCount?: number;
}) {
  const countdown = getTripCountdown(trip.startDate, trip.endDate);
  const remainingPaise = trip.estimatedBudgetPaise - totalSpentPaise;
  const friendsCount = memberCount ?? trip.memberCount ?? trip.memberIds.length;

  const badgeColors =
    countdown.status === "ongoing"
      ? "bg-emerald-500/20 text-emerald-100 border-emerald-400/40"
      : countdown.status === "completed"
      ? "bg-slate-500/25 text-slate-100 border-slate-400/40"
      : "bg-blue-400/20 text-white border-blue-300/40";

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 p-6 text-white shadow-md">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide uppercase ${badgeColors}`}
            >
              <Clock className="h-3.5 w-3.5" />
              {countdown.label}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-blue-200">
              <MapPin className="h-3.5 w-3.5" />
              {trip.destination}
            </span>
          </div>

          <h2 className="mt-3 text-2xl font-extrabold tracking-tight uppercase sm:text-3xl">
            {trip.name}
          </h2>
          {trip.description ? (
            <p className="mt-1.5 max-w-2xl text-sm text-blue-100/85">
              {trip.description}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:min-w-[380px]">
          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
            <p className="flex items-center gap-1 text-[11px] font-medium text-blue-200">
              <Calendar className="h-3.5 w-3.5" />
              Departure
            </p>
            <p className="mt-1 text-sm font-semibold">
              {formatDisplayDate(trip.startDate)}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
            <p className="flex items-center gap-1 text-[11px] font-medium text-blue-200">
              <Calendar className="h-3.5 w-3.5" />
              Return
            </p>
            <p className="mt-1 text-sm font-semibold">
              {formatDisplayDate(trip.endDate)}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
            <p className="flex items-center gap-1 text-[11px] font-medium text-blue-200">
              <Users className="h-3.5 w-3.5" />
              Friends
            </p>
            <p className="mt-1 text-sm font-semibold">
              {friendsCount} {friendsCount === 1 ? "friend" : "friends"}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
            <p className="flex items-center gap-1 text-[11px] font-medium text-blue-200">
              <Wallet className="h-3.5 w-3.5" />
              Total Budget
            </p>
            <p className="mt-1 text-sm font-semibold">
              {formatCurrency(trip.estimatedBudgetPaise, trip.currency)}
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-white/10 p-3 backdrop-blur-sm sm:col-span-2">
            <p className="text-[11px] font-medium text-blue-200">Remaining Budget</p>
            <p
              className={`mt-1 text-sm font-bold ${
                remainingPaise < 0 ? "text-rose-300" : "text-emerald-300"
              }`}
            >
              {formatCurrency(remainingPaise, trip.currency)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
