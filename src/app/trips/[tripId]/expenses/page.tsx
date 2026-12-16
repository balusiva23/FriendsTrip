"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Edit3,
  ExternalLink,
  History,
  PlusCircle,
  ReceiptIndianRupee,
  Scale,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { TripShell } from "@/components/trips/TripShell";
import { ExpenseFormPanel } from "@/components/expenses/ExpenseFormPanel";
import { ExpenseCharts } from "@/components/expenses/ExpenseCharts";
import { SettlementPanel } from "@/components/expenses/SettlementPanel";
import { EmptyState } from "@/components/ui/StateViews";
import { deleteTripExpense } from "@/lib/firestore";
import { formatCurrency } from "@/utils/currency";
import { formatDisplayDate } from "@/utils/dates";
import {
  computeMemberBalances,
  computeTotalSpentPaise,
  EXPENSE_CATEGORIES,
  getCategoryLabel,
  getPaymentModeLabel,
} from "@/utils/finance";
import type { Expense, ExpenseCategory } from "@/types";

type ExpenseTab = "list" | "analytics" | "settlement";

export default function TripExpensesPage() {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<ExpenseTab>("list");
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "all">("all");
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  return (
    <TripShell subtitle="Record money spent on the trip, view charts, and see who owes whom.">
      {({ trip, members, expenses, myMember, isTripAdmin }) => {
        const billExpenses = expenses.filter((e) => !e.isSettlement);
        const totalSpentPaise = computeTotalSpentPaise(expenses);
        const remainingPaise = trip.estimatedBudgetPaise - totalSpentPaise;
        const balances = computeMemberBalances(members, expenses);

        const filteredExpenses = expenses.filter((exp) => {
          const matchesCategory =
            categoryFilter === "all" || exp.category === categoryFilter;
          const q = searchQuery.trim().toLowerCase();
          const matchesQuery =
            !q ||
            exp.title.toLowerCase().includes(q) ||
            exp.paidByName.toLowerCase().includes(q) ||
            exp.notes.toLowerCase().includes(q);
          return matchesCategory && matchesQuery;
        });

        const handleDelete = async (exp: Expense) => {
          const ok = window.confirm(
            `Delete expense "${exp.title}" (${formatCurrency(exp.amountPaise, trip.currency)})?`
          );
          if (!ok) return;
          try {
            await deleteTripExpense(trip.id, exp.id);
            toast.success("Expense deleted.");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not delete expense.");
          }
        };

        return (
          <div className="space-y-6">
            {/* Simple beginner guide */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-950 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              <strong>How Expenses work:</strong> Add bills actually spent on the trip
              (hotel, food, cab, tickets). Pick who paid and who shared it—then open{" "}
              <strong>Who Owes Whom</strong> to see the easiest way to settle up.
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Trip Budget
                </p>
                <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {formatCurrency(trip.estimatedBudgetPaise, trip.currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Spent
                </p>
                <p className="mt-1.5 text-lg font-bold text-amber-600 dark:text-amber-400">
                  {formatCurrency(totalSpentPaise, trip.currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Remaining Budget
                </p>
                <p
                  className={`mt-1.5 text-lg font-bold ${
                    remainingPaise < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {formatCurrency(remainingPaise, trip.currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Bills
                </p>
                <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                  {billExpenses.length}
                </p>
              </div>
            </div>

            {/* Action bar + Sub-tabs */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("list")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    activeTab === "list"
                      ? "bg-blue-900 text-white dark:bg-blue-600"
                      : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <ReceiptIndianRupee className="h-3.5 w-3.5" />
                  All Bills ({expenses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("analytics")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    activeTab === "analytics"
                      ? "bg-blue-900 text-white dark:bg-blue-600"
                      : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Spending Breakdown
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("settlement")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    activeTab === "settlement"
                      ? "bg-blue-900 text-white dark:bg-blue-600"
                      : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" />
                  Who Owes Whom
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingExpense(null);
                  setShowForm(true);
                  setActiveTab("list");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-800 dark:bg-blue-600"
              >
                <PlusCircle className="h-4 w-4" />
                Add Expense
              </button>
            </div>

            {showForm && userProfile ? (
              <ExpenseFormPanel
                key={editingExpense?.id || "new"}
                tripId={trip.id}
                currency={trip.currency}
                members={members}
                currentUser={userProfile}
                editingExpense={editingExpense}
                onDone={() => {
                  setShowForm(false);
                  setEditingExpense(null);
                }}
              />
            ) : null}

            {activeTab === "analytics" ? (
              <ExpenseCharts
                expenses={expenses}
                balances={balances}
                currency={trip.currency}
              />
            ) : null}

            {activeTab === "settlement" ? (
              <SettlementPanel
                tripId={trip.id}
                tripName={trip.name}
                currency={trip.currency}
                totalSpentPaise={totalSpentPaise}
                balances={balances}
                currentUser={userProfile}
              />
            ) : null}

            {activeTab === "list" ? (
              <div className="space-y-4">
                {/* Search and Category Filter */}
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search expenses, payer, or notes..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as ExpenseCategory | "all")
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="all">All Categories</option>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredExpenses.length === 0 ? (
                  <EmptyState
                    title="No expenses found"
                    description={
                      expenses.length === 0
                        ? "Record your first trip expense—flight, hotel, food, or cab—and FriendsTrip will split it automatically."
                        : "Try clearing your search or category filter."
                    }
                    icon={<ReceiptIndianRupee className="h-6 w-6" />}
                  />
                ) : (
                  <div className="space-y-3">
                    {filteredExpenses.map((exp) => {
                      const canEdit =
                        exp.createdBy === myMember.uid || isTripAdmin;
                      const showHistory = expandedHistoryId === exp.id;
                      return (
                        <div
                          key={exp.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  {exp.isSettlement ? "Settlement Payment" : getCategoryLabel(exp.category)}
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  {formatDisplayDate(exp.date)} •{" "}
                                  {getPaymentModeLabel(exp.paymentMode)}
                                </span>
                              </div>
                              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                                {exp.title}
                              </h4>
                              <p className="text-xs text-slate-600 dark:text-slate-300">
                                Paid by <strong>{exp.paidByName}</strong> • Split (
                                {exp.splitType}) across {exp.splits?.length || 0} member(s)
                              </p>
                              {exp.notes ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {exp.notes}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex flex-col items-start gap-2 sm:items-end">
                              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                                {formatCurrency(exp.amountPaise, trip.currency)}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {exp.receiptUrl ? (
                                  <a
                                    href={exp.receiptUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50 dark:border-slate-700 dark:text-blue-400"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Receipt
                                  </a>
                                ) : null}
                                {exp.editHistory && exp.editHistory.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedHistoryId(showHistory ? null : exp.id)
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                                  >
                                    <History className="h-3 w-3" />
                                    Edits ({exp.editHistory.length})
                                  </button>
                                ) : null}
                                {canEdit ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingExpense(exp);
                                        setShowForm(true);
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(exp)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Delete
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {showHistory && exp.editHistory?.length ? (
                            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                              <p className="font-semibold text-slate-700 dark:text-slate-200">
                                Edit Audit History
                              </p>
                              <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-300">
                                {exp.editHistory.map((h, i) => (
                                  <li key={i}>
                                    <strong>{h.editedByName}</strong> (
                                    {new Date(h.editedAt).toLocaleString()}): {h.summary}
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
      }}
    </TripShell>
  );
}
