"use client";

import React from "react";
import { ArrowRight, CheckCircle2, Copy, MessageCircle, Scale } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/utils/currency";
import {
  computeMinimalSettlements,
  type MemberFinancialBalance,
} from "@/utils/finance";
import type { CurrencyCode } from "@/types";

export function SettlementPanel({
  tripName,
  currency,
  totalSpentPaise,
  balances,
}: {
  tripName: string;
  currency: CurrencyCode;
  totalSpentPaise: number;
  balances: MemberFinancialBalance[];
}) {
  const settlements = computeMinimalSettlements(balances);

  const buildSummaryText = () => {
    const lines = [
      `*${tripName} — Final Settlement*`,
      `Total Expenses: ${formatCurrency(totalSpentPaise, currency)}`,
      "",
    ];

    if (settlements.length === 0) {
      lines.push("Everyone is settled up!");
    } else {
      lines.push("Suggested Transfers:");
      for (const s of settlements) {
        lines.push(
          `• ${s.fromName} pays ${formatCurrency(s.amountPaise, currency)} to ${s.toName}`
        );
      }
    }
    return lines.join("\n");
  };

  const handleCopySummary = async () => {
    await navigator.clipboard.writeText(buildSummaryText());
    toast.success("Settlement summary copied!");
  };

  const handleWhatsAppShare = () => {
    const ok = window.confirm(
      "Open WhatsApp to share this expense settlement summary with your group?"
    );
    if (!ok) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(buildSummaryText())}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-5">
      {/* Suggested Transfers */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Scale className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Final Settlement Suggestions
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Minimized transfers calculated in exact minor units ({currency}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Summary
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Share on WhatsApp
            </button>
          </div>
        </div>

        {settlements.length === 0 ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            All members are completely settled up!
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {settlements.map((item, idx) => (
              <div
                key={`${item.fromUid}-${item.toUid}-${idx}`}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-rose-700 dark:text-rose-400">
                    {item.fromName}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    pays <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {item.toName}
                  </span>
                </div>
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  {formatCurrency(item.amountPaise, currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Member Breakdown Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Member-by-Member Financial Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Friend</th>
                <th className="px-5 py-3 font-semibold">Amount Paid</th>
                <th className="px-5 py-3 font-semibold">Individual Share</th>
                <th className="px-5 py-3 font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {balances.map((b) => (
                <tr key={b.uid}>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {b.displayName}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                    {formatCurrency(b.paidPaise, currency)}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                    {formatCurrency(b.sharePaise, currency)}
                  </td>
                  <td className="px-5 py-3.5 font-bold">
                    {b.netPaise > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Receive {formatCurrency(b.netPaise, currency)}
                      </span>
                    ) : b.netPaise < 0 ? (
                      <span className="text-rose-600 dark:text-rose-400">
                        Owe {formatCurrency(-b.netPaise, currency)}
                      </span>
                    ) : (
                      <span className="text-slate-500">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
