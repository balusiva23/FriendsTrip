"use client";

import React, { useState } from "react";
import { Bot, Send } from "lucide-react";
import { formatCurrency } from "@/utils/currency";
import { getTripCountdown } from "@/utils/dates";
import {
  computeContributionSummary,
  computeMemberBalances,
  computeMinimalSettlements,
  computeTotalSpentPaise,
  EXPENSE_CATEGORIES,
} from "@/utils/finance";
import type {
  AgencyBooking,
  Contribution,
  Expense,
  Trip,
  TripMember,
} from "@/types";

const QUICK_QUESTIONS = [
  "What is our total expense?",
  "Who has pending contributions?",
  "What is the remaining budget?",
  "How much did we spend on hotels?",
  "How much is pending for the agency?",
  "Who owes whom?",
];

function answerTripQuestion(
  question: string,
  data: {
    trip: Trip;
    members: TripMember[];
    expenses: Expense[];
    contributions: Contribution[];
    bookings: AgencyBooking[];
  }
): string {
  const q = question.trim().toLowerCase();
  const { trip, members, expenses, contributions, bookings } = data;
  const totalSpent = computeTotalSpentPaise(expenses);
  const remaining = trip.estimatedBudgetPaise - totalSpent;

  if (!q) return "Ask a question about your trip budget, expenses, contributions, or agency payments.";

  // Category spend lookup
  for (const cat of EXPENSE_CATEGORIES) {
    const keyword = cat.label.toLowerCase().split(" ")[0];
    if (
      q.includes(keyword) ||
      (cat.value === "hotel" && q.includes("stay")) ||
      (cat.value === "cab_transport" && (q.includes("cab") || q.includes("taxi") || q.includes("transport")))
    ) {
      const catTotal = expenses
        .filter((e) => e.category === cat.value)
        .reduce((s, e) => s + e.amountPaise, 0);
      return `Total spent on ${cat.label}: ${formatCurrency(catTotal, trip.currency)}.`;
    }
  }

  // Pending contributions
  if (q.includes("pending") && q.includes("contribut")) {
    const summary = computeContributionSummary(members, contributions);
    const pendingList = summary.memberBreakdown.filter((m) => m.pendingPaise > 0);
    const zeroList = summary.memberBreakdown.filter(
      (m) => m.verifiedPaise === 0 && m.pendingPaise === 0
    );

    const parts: string[] = [];
    if (pendingList.length > 0) {
      parts.push(
        `Waiting confirmation: ${pendingList
          .map((m) => `${m.displayName} (${formatCurrency(m.pendingPaise, trip.currency)})`)
          .join(", ")}.`
      );
    }
    if (zeroList.length > 0) {
      parts.push(
        `No contributions recorded yet: ${zeroList.map((m) => m.displayName).join(", ")}.`
      );
    }
    return parts.length > 0
      ? parts.join(" ")
      : `All ${members.length} friends have confirmed contributions totaling ${formatCurrency(summary.verifiedPaise, trip.currency)}.`;
  }

  // Agency pending
  if (q.includes("agency") || q.includes("package")) {
    if (bookings.length === 0) {
      return "No travel agency bookings have been added for this trip yet.";
    }
    const pkgTotal = bookings.reduce((s, b) => s + b.packageAmountPaise, 0);
    const paidTotal = bookings.reduce((s, b) => s + b.advancePaidPaise, 0);
    const pendingTotal = Math.max(0, pkgTotal - paidTotal);
    return `Agency total: ${formatCurrency(pkgTotal, trip.currency)} | Paid: ${formatCurrency(
      paidTotal,
      trip.currency
    )} | Pending: ${formatCurrency(pendingTotal, trip.currency)}.`;
  }

  // Settlement / who owes whom
  if (q.includes("owe") || q.includes("settle")) {
    const settlements = computeMinimalSettlements(computeMemberBalances(members, expenses));
    if (settlements.length === 0) return "Everyone is settled up right now!";
    return settlements
      .map(
        (s) =>
          `${s.fromName} owes ${formatCurrency(s.amountPaise, trip.currency)} to ${s.toName}`
      )
      .join(" | ");
  }

  // Remaining budget
  if (q.includes("remain") || q.includes("left") && q.includes("budget")) {
    return `Estimated budget is ${formatCurrency(
      trip.estimatedBudgetPaise,
      trip.currency
    )}, total spent is ${formatCurrency(totalSpent, trip.currency)}, and remaining budget is ${formatCurrency(
      remaining,
      trip.currency
    )}.`;
  }

  // Countdown / days left
  if (q.includes("day") || q.includes("countdown") || q.includes("when")) {
    const cd = getTripCountdown(trip.startDate, trip.endDate);
    return `${trip.name} (${trip.startDate} to ${trip.endDate}): ${cd.label}.`;
  }

  // Total expense
  if (q.includes("expense") || q.includes("spent") || q.includes("total")) {
    return `Total expenses across ${expenses.length} bill(s): ${formatCurrency(
      totalSpent,
      trip.currency
    )}.`;
  }

  // Specific member lookup
  for (const m of members) {
    const first = m.displayName.toLowerCase().split(" ")[0];
    if (first && q.includes(first)) {
      const bal = computeMemberBalances(members, expenses).find((b) => b.uid === m.uid);
      if (bal) {
        return `${m.displayName} paid ${formatCurrency(
          bal.paidPaise,
          trip.currency
        )} and their fair share is ${formatCurrency(bal.sharePaise, trip.currency)}.`;
      }
    }
  }

  return "I can answer rule-based questions about total expenses, remaining budget, category spending (hotel, food, flights, cab), pending contributions, agency balance, countdown, and who owes whom.";
}

export function TripAssistantCard(props: {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  contributions: Contribution[];
  bookings: AgencyBooking[];
}) {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<Array<{ q: string; a: string }>>([]);

  const ask = (qText: string) => {
    const clean = qText.trim();
    if (!clean) return;
    const answer = answerTripQuestion(clean, props);
    setHistory((prev) => [...prev.slice(-4), { q: clean, a: answer }]);
    setQuestion("");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Bot className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Rule-Based Trip Assistant
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Instant ₹0 helper using your trip&apos;s live data (no paid AI APIs).
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((qText) => (
          <button
            key={qText}
            type="button"
            onClick={() => ask(qText)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {qText}
          </button>
        ))}
      </div>

      {history.length > 0 ? (
        <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
          {history.map((item, idx) => (
            <div key={idx} className="space-y-0.5">
              <p className="font-semibold text-blue-900 dark:text-blue-300">
                Q: {item.q}
              </p>
              <p className="text-slate-700 dark:text-slate-200">A: {item.a}</p>
            </div>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          placeholder="Ask e.g. 'How much did we spend on food?'"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="submit"
          disabled={!question.trim()}
          className="inline-flex items-center gap-1 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
        >
          <Send className="h-3.5 w-3.5" />
          Ask
        </button>
      </form>
    </div>
  );
}
