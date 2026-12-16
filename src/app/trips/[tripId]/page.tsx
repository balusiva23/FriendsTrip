"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Edit3,
  MessageCircle,
  Share2,
  Shield,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useTripContributions } from "@/hooks/useTripContributions";
import { TripShell } from "@/components/trips/TripShell";
import { TripCountdownCard } from "@/components/trips/TripCountdownCard";
import { TripExportsAndBackup } from "@/components/trips/TripExportsAndBackup";
import { TripAssistantCard } from "@/components/trips/TripAssistantCard";
import { UserAvatar } from "@/components/ui/StateViews";
import { updateTripDetails } from "@/lib/firestore";
import { formatCurrency, fromMinorUnits, SUPPORTED_CURRENCIES, toMinorUnits } from "@/utils/currency";
import { computeTotalSpentPaise } from "@/utils/finance";
import type { Announcement, CurrencyCode, Expense, Trip, TripMember } from "@/types";

function TripOverviewTools({
  trip,
  members,
  expenses,
  announcements,
}: {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  announcements: Announcement[];
}) {
  const { contributions, bookings } = useTripContributions(trip.id, true);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TripExportsAndBackup
        trip={trip}
        members={members}
        expenses={expenses}
        announcements={announcements}
      />
      <TripAssistantCard
        trip={trip}
        members={members}
        expenses={expenses}
        contributions={contributions}
        bookings={bookings}
      />
    </div>
  );
}

function EditTripForm({
  trip,
  onClose,
}: {
  trip: Trip;
  onClose: () => void;
}) {
  const [name, setName] = useState(trip.name);
  const [destination, setDestination] = useState(trip.destination);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [currency, setCurrency] = useState<CurrencyCode>(trip.currency);
  const [budget, setBudget] = useState(String(fromMinorUnits(trip.estimatedBudgetPaise)));
  const [description, setDescription] = useState(trip.description || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (endDate < startDate) {
      toast.error("Return date cannot be earlier than departure date.");
      return;
    }
    setSaving(true);
    try {
      await updateTripDetails(trip.id, {
        name: name.trim(),
        destination: destination.trim(),
        startDate,
        endDate,
        currency,
        estimatedBudgetPaise: toMinorUnits(budget),
        description: description.trim(),
      });
      toast.success("Trip details updated.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update trip.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
    >
      <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Trip Details</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Trip Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Destination
          </label>
          <input
            type="text"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Departure Date
          </label>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Return Date
          </label>
          <input
            type="date"
            required
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Currency
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Estimated Budget
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            required
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export default function TripOverviewPage() {
  const [editing, setEditing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  return (
    <TripShell>
      {({ trip, members, expenses, announcements, myRole, isTripAdmin }) => {
        const totalSpentPaise = computeTotalSpentPaise(expenses);
        const remainingPaise = trip.estimatedBudgetPaise - totalSpentPaise;
        const inviteUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/trips?join=${trip.inviteCode}`
            : `/trips?join=${trip.inviteCode}`;

        const copyCode = async () => {
          await navigator.clipboard.writeText(trip.inviteCode);
          setCopiedCode(true);
          toast.success("Invitation code copied!");
          setTimeout(() => setCopiedCode(false), 2000);
        };

        const copyInviteLink = async () => {
          await navigator.clipboard.writeText(inviteUrl);
          toast.success("Invitation link copied!");
        };

        const shareOnWhatsApp = () => {
          const message = `Join our trip "${trip.name}" (${trip.destination}) on FriendsTrip!\n\nInvite Code: ${trip.inviteCode}\nLink: ${inviteUrl}`;
          const confirmed = window.confirm(
            "Open WhatsApp to share this trip invitation with your friends?"
          );
          if (!confirmed) return;
          window.open(
            `https://wa.me/?text=${encodeURIComponent(message)}`,
            "_blank",
            "noopener,noreferrer"
          );
        };

        return (
          <div className="space-y-6">
            <TripCountdownCard
              trip={trip}
              totalSpentPaise={totalSpentPaise}
              memberCount={members.length}
            />

            {editing && isTripAdmin ? (
              <EditTripForm trip={trip} onClose={() => setEditing(false)} />
            ) : null}

            {/* Role & Invite Row */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Share2 className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    Invite Friends
                  </h3>
                  {isTripAdmin ? (
                    <button
                      type="button"
                      onClick={() => setEditing((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Trip
                    </button>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Only friends with this invitation code can join this private trip.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-base font-bold tracking-widest text-blue-900 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
                    {trip.inviteCode}
                  </div>
                  <button
                    type="button"
                    onClick={copyCode}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy Code
                  </button>
                  <button
                    type="button"
                    onClick={copyInviteLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={shareOnWhatsApp}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Shield className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    Your Trip Access
                  </h3>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 capitalize dark:bg-blue-950 dark:text-blue-300">
                    {myRole.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-slate-500 dark:text-slate-400">Spent so far</p>
                    <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {formatCurrency(totalSpentPaise, trip.currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <p className="text-slate-500 dark:text-slate-400">Remaining budget</p>
                    <p
                      className={`mt-1 text-base font-bold ${
                        remainingPaise < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {formatCurrency(remainingPaise, trip.currency)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Members preview & Updates preview */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Users className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    Trip Friends ({members.length})
                  </h3>
                  <Link
                    href={`/trips/${trip.id}/members`}
                    className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Manage members
                  </Link>
                </div>
                <div className="mt-4 space-y-2.5">
                  {members.slice(0, 5).map((member) => (
                    <div
                      key={member.uid}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={member.displayName}
                          photoURL={member.photoURL}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {member.displayName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {member.email}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 capitalize shadow-xs dark:bg-slate-900 dark:text-slate-300">
                        {member.role.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Wallet className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    Recent Updates & Expenses
                  </h3>
                  <Link
                    href={`/trips/${trip.id}/expenses`}
                    className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Open expenses
                  </Link>
                </div>
                {announcements.length === 0 && expenses.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                    Your trip is ready! Invite friends first, then add expenses,
                    contributions, chat messages, and updates as we move into Phases 2–4.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 text-xs">
                    {announcements.slice(0, 2).map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 dark:border-blue-900 dark:bg-blue-950/40"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {ann.title}
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                          {ann.body}
                        </p>
                      </div>
                    ))}
                    {expenses.slice(0, 3).map((exp) => (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50"
                      >
                        <span>
                          <strong className="text-slate-900 dark:text-white">
                            {exp.title}
                          </strong>{" "}
                          • {exp.paidByName}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(exp.amountPaise, trip.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <TripOverviewTools
              trip={trip}
              members={members}
              expenses={expenses}
              announcements={announcements}
            />
          </div>
        );
      }}
    </TripShell>
  );
}
