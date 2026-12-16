"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency, fromMinorUnits } from "@/utils/currency";
import {
  computeCategoryTotals,
  type MemberFinancialBalance,
} from "@/utils/finance";
import type { CurrencyCode, Expense } from "@/types";

export function ExpenseCharts({
  expenses,
  balances,
  currency,
}: {
  expenses: Expense[];
  balances: MemberFinancialBalance[];
  currency: CurrencyCode;
}) {
  const categoryData = computeCategoryTotals(expenses).map((item) => ({
    name: item.label,
    amount: fromMinorUnits(item.amountPaise),
    amountPaise: item.amountPaise,
    color: item.color,
  }));

  const memberData = balances.map((b) => ({
    name: b.displayName.split(" ")[0],
    fullName: b.displayName,
    paid: fromMinorUnits(b.paidPaise),
    share: fromMinorUnits(b.sharePaise),
  }));

  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        Add expenses to view category-wise and member-wise spending charts.
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Category Spending Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Category-wise Spending
        </h3>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="name"
                width={110}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(value) =>
                  formatCurrency(Math.round(Number(value) * 100), currency)
                }
              />
              <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                {categoryData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Member Spending Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Member-wise Paid vs. Share
        </h3>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={memberData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value) =>
                  formatCurrency(Math.round(Number(value) * 100), currency)
                }
              />
              <Legend />
              <Bar dataKey="paid" name="Paid" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
              <Bar dataKey="share" name="Individual Share" fill="#38bdf8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
