"use client";

import React, { useMemo, useState } from "react";
import { Loader2, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { addTripExpense, updateTripExpense } from "@/lib/firestore";
import { formatCurrency, fromMinorUnits, toMinorUnits } from "@/utils/currency";
import {
  computeEqualSplits,
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
} from "@/utils/finance";
import type {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  PaymentMode,
  SplitType,
  TripMember,
  UserProfile,
} from "@/types";

export function ExpenseFormPanel({
  tripId,
  currency,
  members,
  currentUser,
  editingExpense,
  onDone,
}: {
  tripId: string;
  currency: CurrencyCode;
  members: TripMember[];
  currentUser: UserProfile;
  editingExpense?: Expense | null;
  onDone: () => void;
}) {
  const allMemberIds = useMemo(() => members.map((m) => m.uid), [members]);

  const [title, setTitle] = useState(editingExpense?.title || "");
  const [amountInput, setAmountInput] = useState(
    editingExpense ? String(fromMinorUnits(editingExpense.amountPaise)) : ""
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category || "food"
  );
  const [paidBy, setPaidBy] = useState(
    editingExpense?.paidBy || currentUser.uid || allMemberIds[0] || ""
  );
  const [date, setDate] = useState(
    editingExpense?.date || new Date().toISOString().slice(0, 10)
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    editingExpense?.paymentMode || "upi"
  );
  const [splitType, setSplitType] = useState<SplitType>(
    editingExpense?.splitType || "equal"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    editingExpense?.includedMemberIds?.length
      ? editingExpense.includedMemberIds
      : allMemberIds
  );
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const m of members) {
      const existingSplit = editingExpense?.splits?.find((s) => s.uid === m.uid);
      initial[m.uid] = existingSplit
        ? String(fromMinorUnits(existingSplit.amountPaise))
        : "0";
    }
    return initial;
  });
  const [notes, setNotes] = useState(editingExpense?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(editingExpense?.receiptUrl || "");
  const [saving, setSaving] = useState(false);

  const totalPaise = toMinorUnits(amountInput);

  const computedSplits = useMemo((): {
    splits: ExpenseSplit[];
    includedMemberIds: string[];
    customRemainingPaise: number;
    error: string | null;
  } => {
    if (totalPaise <= 0) {
      return {
        splits: [],
        includedMemberIds: [],
        customRemainingPaise: 0,
        error: "Enter an amount greater than 0.",
      };
    }

    if (splitType === "equal") {
      const splits = computeEqualSplits(totalPaise, allMemberIds);
      return {
        splits,
        includedMemberIds: allMemberIds,
        customRemainingPaise: 0,
        error: splits.length === 0 ? "No trip members found." : null,
      };
    }

    if (splitType === "selected") {
      if (selectedIds.length === 0) {
        return {
          splits: [],
          includedMemberIds: [],
          customRemainingPaise: 0,
          error: "Select at least one member for this split.",
        };
      }
      const splits = computeEqualSplits(totalPaise, selectedIds);
      return {
        splits,
        includedMemberIds: selectedIds,
        customRemainingPaise: 0,
        error: null,
      };
    }

    // Custom split
    const splits: ExpenseSplit[] = members
      .map((m) => ({
        uid: m.uid,
        amountPaise: toMinorUnits(customAmounts[m.uid] || "0"),
      }))
      .filter((s) => s.amountPaise > 0);

    const allocated = splits.reduce((sum, s) => sum + s.amountPaise, 0);
    const remaining = totalPaise - allocated;
    return {
      splits,
      includedMemberIds: splits.map((s) => s.uid),
      customRemainingPaise: remaining,
      error:
        remaining !== 0
          ? `Custom amounts must equal ${formatCurrency(totalPaise, currency)}.`
          : null,
    };
  }, [totalPaise, splitType, allMemberIds, selectedIds, members, customAmounts, currency]);

  const toggleMemberSelection = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter an expense title.");
      return;
    }
    if (computedSplits.error) {
      toast.error(computedSplits.error);
      return;
    }
    if (
      receiptUrl.trim() &&
      !receiptUrl.trim().startsWith("http://") &&
      !receiptUrl.trim().startsWith("https://")
    ) {
      toast.error("Receipt URL must start with http:// or https://");
      return;
    }

    const payer = members.find((m) => m.uid === paidBy);
    const payload = {
      title: title.trim(),
      amountPaise: totalPaise,
      category,
      paidBy,
      paidByName: payer?.displayName || currentUser.displayName,
      date,
      paymentMode,
      splitType,
      includedMemberIds: computedSplits.includedMemberIds,
      splits: computedSplits.splits,
      notes,
      receiptUrl,
    };

    setSaving(true);
    try {
      if (editingExpense) {
        await updateTripExpense(tripId, editingExpense, payload, currentUser);
        toast.success("Expense updated and edit history recorded.");
      } else {
        await addTripExpense(tripId, payload, currentUser);
        toast.success("Expense added!");
      }
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save expense.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {editingExpense ? "Edit Expense" : "Add New Expense"}
        </h3>
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Expense Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Havelock Ferry Tickets"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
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
            placeholder="0.00"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Category *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Paid By *
          </label>
          <select
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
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
            Date *
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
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

        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Receipt Link (Optional)
          </label>
          <input
            type="url"
            placeholder="Paste a Google Drive or photo link if you have a bill"
            value={receiptUrl}
            onChange={(e) => setReceiptUrl(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      {/* Split Method */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            How should this bill be split?
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "equal", label: "Split Equally (Everyone)" },
                { id: "selected", label: "Only Some Friends" },
                { id: "custom", label: "Enter Exact Amounts" },
              ] as Array<{ id: SplitType; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSplitType(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  splitType === opt.id
                    ? "bg-blue-900 text-white dark:bg-blue-600"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {splitType === "equal" ? (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Split equally across all {members.length} trip members
            {totalPaise > 0 && members.length > 0
              ? ` (~${formatCurrency(Math.floor(totalPaise / members.length), currency)} per person)`
              : ""}
            .
          </p>
        ) : null}

        {splitType === "selected" ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => {
              const checked = selectedIds.includes(m.uid);
              const splitAmt = computedSplits.splits.find((s) => s.uid === m.uid)?.amountPaise;
              return (
                <label
                  key={m.uid}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                    checked
                      ? "border-blue-400 bg-blue-50/70 dark:border-blue-700 dark:bg-blue-950/40"
                      : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMemberSelection(m.uid)}
                      className="rounded border-slate-300"
                    />
                    {m.displayName}
                  </span>
                  {checked && splitAmt ? (
                    <span className="font-semibold text-blue-800 dark:text-blue-300">
                      {formatCurrency(splitAmt, currency)}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        ) : null}

        {splitType === "custom" ? (
          <div className="mt-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((m) => (
                <div
                  key={m.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                    {m.displayName}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={customAmounts[m.uid] ?? "0"}
                    onChange={(e) =>
                      setCustomAmounts((prev) => ({
                        ...prev,
                        [m.uid]: e.target.value,
                      }))
                    }
                    className="w-24 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-right text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              ))}
            </div>
            <p
              className={`text-xs font-semibold ${
                computedSplits.customRemainingPaise === 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {computedSplits.customRemainingPaise === 0
                ? "Allocated 100% accurately."
                : computedSplits.customRemainingPaise > 0
                ? `Remaining to assign: ${formatCurrency(
                    computedSplits.customRemainingPaise,
                    currency
                  )}`
                : `Over-assigned by: ${formatCurrency(
                    -computedSplits.customRemainingPaise,
                    currency
                  )}`}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Notes (Optional)
        </label>
        <input
          type="text"
          placeholder="Booking ref, restaurant name, or remarks..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : editingExpense ? (
            <Save className="h-3.5 w-3.5" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {saving
            ? "Saving..."
            : editingExpense
            ? "Save Changes"
            : "Add Expense"}
        </button>
      </div>
    </form>
  );
}
