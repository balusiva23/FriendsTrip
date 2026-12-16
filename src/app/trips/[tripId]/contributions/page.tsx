"use client";

import React, { useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  HandCoins,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTripContributions } from "@/hooks/useTripContributions";
import { TripShell } from "@/components/trips/TripShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import {
  addAgencyInstallment,
  addTripContribution,
  createAgencyBooking,
  deleteAgencyBooking,
  deleteTripContribution,
  updateContributionStatus,
} from "@/lib/firestore";
import { formatCurrency, toMinorUnits } from "@/utils/currency";
import { formatDisplayDate } from "@/utils/dates";
import { computeContributionSummary, PAYMENT_MODES, getPaymentModeLabel } from "@/utils/finance";
import type { AgencyBooking, CurrencyCode, PaymentMode, TripMember, UserProfile } from "@/types";

function ContributionsTabContent({
  tripId,
  currency,
  members,
  currentUser,
  isTripAdmin,
}: {
  tripId: string;
  currency: CurrencyCode;
  members: TripMember[];
  currentUser: UserProfile;
  isTripAdmin: boolean;
}) {
  const { contributions, bookings, loading, error } = useTripContributions(tripId, true);

  const [subTab, setSubTab] = useState<"contributions" | "agency">("contributions");

  // Contribution form state
  const [showContribForm, setShowContribForm] = useState(false);
  const [memberId, setMemberId] = useState(currentUser.uid);
  const [amountInput, setAmountInput] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("upi");
  const [proofUrl, setProofUrl] = useState("");
  const [status, setStatus] = useState<"pending" | "verified">(
    isTripAdmin ? "verified" : "pending"
  );
  const [notes, setNotes] = useState("");
  const [savingContrib, setSavingContrib] = useState(false);

  // Agency form state
  const [showAgencyForm, setShowAgencyForm] = useState(false);
  const [agencyName, setAgencyName] = useState("");
  const [packageAmount, setPackageAmount] = useState("");
  const [initialAdvance, setInitialAdvance] = useState("");
  const [deadline, setDeadline] = useState("");
  const [agencyPayMode, setAgencyPayMode] = useState<PaymentMode>("bank_transfer");
  const [agencyNotes, setAgencyNotes] = useState("");
  const [savingAgency, setSavingAgency] = useState(false);

  // Installment state
  const [installmentBookingId, setInstallmentBookingId] = useState<string | null>(null);
  const [instAmount, setInstAmount] = useState("");
  const [instDate, setInstDate] = useState(new Date().toISOString().slice(0, 10));
  const [instMode, setInstMode] = useState<PaymentMode>("upi");
  const [instNotes, setInstNotes] = useState("");
  const [savingInst, setSavingInst] = useState(false);

  if (loading) return <LoadingState message="Loading contributions and agency payments..." />;
  if (error) return <ErrorState message={error} />;

  const summary = computeContributionSummary(members, contributions);
  const totalAgencyPackagePaise = bookings.reduce((s, b) => s + b.packageAmountPaise, 0);
  const totalAgencyPaidPaise = bookings.reduce((s, b) => s + b.advancePaidPaise, 0);
  const totalAgencyPendingPaise = Math.max(0, totalAgencyPackagePaise - totalAgencyPaidPaise);

  const handleAddContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    const amtPaise = toMinorUnits(amountInput);
    if (amtPaise <= 0) {
      toast.error("Enter a contribution amount greater than 0.");
      return;
    }
    if (
      proofUrl.trim() &&
      !proofUrl.trim().startsWith("http://") &&
      !proofUrl.trim().startsWith("https://")
    ) {
      toast.error("Proof link must start with http:// or https://");
      return;
    }

    const member = members.find((m) => m.uid === memberId);
    setSavingContrib(true);
    try {
      await addTripContribution(
        tripId,
        {
          memberId,
          memberName: member?.displayName || currentUser.displayName,
          amountPaise: amtPaise,
          paymentDate,
          paymentMode,
          proofUrl,
          status: isTripAdmin ? status : "pending",
          notes,
        },
        currentUser,
        isTripAdmin
      );
      toast.success("Contribution recorded!");
      setAmountInput("");
      setProofUrl("");
      setNotes("");
      setShowContribForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record contribution.");
    } finally {
      setSavingContrib(false);
    }
  };

  const handleCreateAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    const pkgPaise = toMinorUnits(packageAmount);
    const advPaise = toMinorUnits(initialAdvance || "0");
    if (!agencyName.trim() || pkgPaise <= 0 || !deadline) {
      toast.error("Agency name, package amount, and deadline are required.");
      return;
    }
    setSavingAgency(true);
    try {
      await createAgencyBooking(
        tripId,
        {
          agencyName,
          packageAmountPaise: pkgPaise,
          initialAdvancePaise: advPaise,
          deadline,
          paymentMode: agencyPayMode,
          notes: agencyNotes,
        },
        currentUser
      );
      toast.success("Agency booking added!");
      setAgencyName("");
      setPackageAmount("");
      setInitialAdvance("");
      setDeadline("");
      setAgencyNotes("");
      setShowAgencyForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save agency booking.");
    } finally {
      setSavingAgency(false);
    }
  };

  const handleAddInstallment = async (e: React.FormEvent, booking: AgencyBooking) => {
    e.preventDefault();
    const amtPaise = toMinorUnits(instAmount);
    if (amtPaise <= 0) {
      toast.error("Installment amount must be greater than 0.");
      return;
    }
    setSavingInst(true);
    try {
      await addAgencyInstallment(
        tripId,
        booking,
        {
          amountPaise: amtPaise,
          paidDate: instDate,
          paymentMode: instMode,
          notes: instNotes,
        },
        currentUser
      );
      toast.success("Agency installment recorded!");
      setInstallmentBookingId(null);
      setInstAmount("");
      setInstNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record installment.");
    } finally {
      setSavingInst(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs leading-relaxed text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
        <p>
          <strong>Money Collected (Contributions):</strong> Track advance cash or UPI
          that friends put into a shared trip fund (for example: Friend A gives ₹5,000,
          Friend B gives ₹3,000).
        </p>
        <p className="mt-1">
          <strong>Travel Agency:</strong> Keep track of your tour package price,
          advance paid, and remaining balance due to the agency.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Confirmed Collected
          </p>
          <p className="mt-1.5 text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(summary.verifiedPaise, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Waiting Confirmation
          </p>
          <p className="mt-1.5 text-lg font-bold text-amber-600 dark:text-amber-400">
            {formatCurrency(summary.pendingPaise, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Paid to Agency
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {formatCurrency(totalAgencyPaidPaise, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Still Due to Agency
          </p>
          <p className="mt-1.5 text-lg font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(totalAgencyPendingPaise, currency)}
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab("contributions")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              subTab === "contributions"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <HandCoins className="h-3.5 w-3.5" />
            Money Collected ({contributions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("agency")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              subTab === "agency"
                ? "bg-blue-900 text-white dark:bg-blue-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Travel Agency ({bookings.length})
          </button>
        </div>

        {subTab === "contributions" ? (
          <button
            type="button"
            onClick={() => setShowContribForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Add Contribution
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowAgencyForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
          >
            <PlusCircle className="h-4 w-4" />
            Add Agency Booking
          </button>
        )}
      </div>

      {/* MEMBER CONTRIBUTIONS TAB */}
      {subTab === "contributions" ? (
        <div className="space-y-5">
          {showContribForm ? (
            <form
              onSubmit={handleAddContribution}
              className="grid gap-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-blue-900 dark:bg-slate-900"
            >
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Member *
                </label>
                <select
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Amount ({currency}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Payment Mode *
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Screenshot / Receipt Link (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={isTripAdmin ? status : "pending"}
                  disabled={!isTripAdmin}
                  onChange={(e) => setStatus(e.target.value as "pending" | "verified")}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="pending">Waiting Confirmation</option>
                  {isTripAdmin ? <option value="verified">Confirmed</option> : null}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="UPI transaction ref or remarks..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <button
                  type="button"
                  onClick={() => setShowContribForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContrib}
                  className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  {savingContrib ? "Saving..." : "Save Contribution"}
                </button>
              </div>
            </form>
          ) : null}

          {/* Member Totals Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              How Much Each Friend Put In
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {summary.memberBreakdown.map((m) => (
                <div
                  key={m.uid}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <p className="font-bold text-slate-900 dark:text-white">{m.displayName}</p>
                  <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                    Confirmed: <strong>{formatCurrency(m.verifiedPaise, currency)}</strong>
                  </p>
                  {m.pendingPaise > 0 ? (
                    <p className="text-amber-600 dark:text-amber-400">
                      Waiting: {formatCurrency(m.pendingPaise, currency)}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {contributions.length === 0 ? (
            <EmptyState
              title="No money collected yet"
              description="Record advance cash or UPI deposits from friends into your shared trip fund here."
              icon={<HandCoins className="h-6 w-6" />}
            />
          ) : (
            <div className="space-y-3">
              {contributions.map((c) => {
                const canDelete = c.createdBy === currentUser.uid || isTripAdmin;
                return (
                  <div
                    key={c.id}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.memberName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            c.status === "verified"
                              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {c.status === "verified" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {c.status === "verified" ? "Confirmed" : "Waiting"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(c.paymentDate)} • {getPaymentModeLabel(c.paymentMode)}
                        {c.notes ? ` • ${c.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(c.amountPaise, currency)}
                      </span>
                      {c.proofUrl ? (
                        <a
                          href={c.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-700 dark:border-slate-700 dark:text-blue-400"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Proof
                        </a>
                      ) : null}
                      {isTripAdmin ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = c.status === "verified" ? "pending" : "verified";
                            await updateContributionStatus(tripId, c.id, next);
                            toast.success(`Marked as ${next}.`);
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          {c.status === "verified" ? "Mark Unconfirmed" : "Confirm"}
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm("Delete this contribution entry?")) return;
                            await deleteTripContribution(tripId, c.id);
                            toast.success("Contribution deleted.");
                          }}
                          className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                          aria-label="Delete contribution"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* AGENCY PAYMENTS TAB */}
      {subTab === "agency" ? (
        <div className="space-y-5">
          {showAgencyForm ? (
            <form
              onSubmit={handleCreateAgency}
              className="grid gap-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3 dark:border-blue-900 dark:bg-slate-900"
            >
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Agency / Vendor Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Island Escapes Travels"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Payment Deadline *
                </label>
                <input
                  type="date"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Total Package Amount ({currency}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={packageAmount}
                  onChange={(e) => setPackageAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Initial Advance Paid (Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={initialAdvance}
                  onChange={(e) => setInitialAdvance(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Advance Payment Mode
                </label>
                <select
                  value={agencyPayMode}
                  onChange={(e) => setAgencyPayMode(e.target.value as PaymentMode)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="Package inclusions or advance receipt reference..."
                  value={agencyNotes}
                  onChange={(e) => setAgencyNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <button
                  type="button"
                  onClick={() => setShowAgencyForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAgency}
                  className="rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  {savingAgency ? "Saving..." : "Save Agency Booking"}
                </button>
              </div>
            </form>
          ) : null}

          {bookings.length === 0 ? (
            <EmptyState
              title="No agency bookings yet"
              description="Track tour operator packages, deadlines, and multiple installment payments here."
              icon={<Building2 className="h-6 w-6" />}
            />
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => {
                const pendingPaise = Math.max(0, b.packageAmountPaise - b.advancePaidPaise);
                const progress =
                  b.packageAmountPaise > 0
                    ? Math.min(100, Math.round((b.advancePaidPaise / b.packageAmountPaise) * 100))
                    : 0;
                const addingInst = installmentBookingId === b.id;

                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {b.agencyName}
                          </h4>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                              b.status === "paid"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : b.status === "partial"
                                ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            }`}
                          >
                            {b.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Deadline: <strong>{formatDisplayDate(b.deadline)}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setInstallmentBookingId(addingInst ? null : b.id)
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add Payment
                        </button>
                        {isTripAdmin ? (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Delete booking "${b.agencyName}"?`)) return;
                              await deleteAgencyBooking(tripId, b.id);
                              toast.success("Agency booking deleted.");
                            }}
                            className="rounded-xl border border-red-200 p-1.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                            aria-label="Delete agency booking"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Totals + Progress */}
                    <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                        <p className="text-slate-500 dark:text-slate-400">Package Total</p>
                        <p className="mt-1 font-bold text-slate-900 dark:text-white">
                          {formatCurrency(b.packageAmountPaise, currency)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                        <p className="text-slate-500 dark:text-slate-400">Advance Paid</p>
                        <p className="mt-1 font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(b.advancePaidPaise, currency)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                        <p className="text-slate-500 dark:text-slate-400">Pending</p>
                        <p className="mt-1 font-bold text-rose-600 dark:text-rose-400">
                          {formatCurrency(pendingPaise, currency)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    {/* Add Installment Form */}
                    {addingInst ? (
                      <form
                        onSubmit={(e) => handleAddInstallment(e, b)}
                        className="mt-4 grid gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 sm:grid-cols-4 dark:border-blue-900 dark:bg-blue-950/30"
                      >
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                          placeholder={`Amount (${currency})`}
                          value={instAmount}
                          onChange={(e) => setInstAmount(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="date"
                          required
                          value={instDate}
                          onChange={(e) => setInstDate(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <select
                          value={instMode}
                          onChange={(e) => setInstMode(e.target.value as PaymentMode)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {PAYMENT_MODES.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Notes"
                            value={instNotes}
                            onChange={(e) => setInstNotes(e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            disabled={savingInst}
                            className="rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                          >
                            {savingInst ? "..." : "Save"}
                          </button>
                        </div>
                      </form>
                    ) : null}

                    {/* Installments list */}
                    {b.installments && b.installments.length > 0 ? (
                      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Payment Installments ({b.installments.length})
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs">
                          {b.installments.map((inst) => (
                            <li
                              key={inst.id}
                              className="flex flex-wrap items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/40"
                            >
                              <span className="text-slate-700 dark:text-slate-300">
                                <strong>{formatDisplayDate(inst.paidDate)}</strong> •{" "}
                                {inst.paidByName} ({getPaymentModeLabel(inst.paymentMode)})
                                {inst.notes ? ` — ${inst.notes}` : ""}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white">
                                {formatCurrency(inst.amountPaise, currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function TripContributionsPage() {
  const { userProfile } = useAuth();

  return (
    <TripShell subtitle="Collect advance trip money from friends and track travel agency payments.">
      {({ trip, members, isTripAdmin }) =>
        userProfile ? (
          <ContributionsTabContent
            tripId={trip.id}
            currency={trip.currency}
            members={members}
            currentUser={userProfile}
            isTripAdmin={isTripAdmin}
          />
        ) : null
      }
    </TripShell>
  );
}
