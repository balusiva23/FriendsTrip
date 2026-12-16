"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  MessageCircle,
  Scale,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { getUserProfile } from "@/lib/auth";
import { recordSettlementPayment } from "@/lib/firestore";
import { formatCurrency, fromMinorUnits } from "@/utils/currency";
import {
  computeMinimalSettlements,
  type MemberFinancialBalance,
} from "@/utils/finance";
import type { CurrencyCode, PaymentMode, UserProfile } from "@/types";

export function SettlementPanel({
  tripId,
  tripName,
  currency,
  totalSpentPaise,
  balances,
  currentUser,
}: {
  tripId: string;
  tripName: string;
  currency: CurrencyCode;
  totalSpentPaise: number;
  balances: MemberFinancialBalance[];
  currentUser?: UserProfile | null;
}) {
  const settlements = computeMinimalSettlements(balances);
  const recipientKey = Array.from(new Set(settlements.map((s) => s.toUid)))
    .sort()
    .join(",");
  const [upiByUid, setUpiByUid] = useState<Record<string, string>>({});
  const [payModeByKey, setPayModeByKey] = useState<Record<string, PaymentMode>>({});
  const [settlingKey, setSettlingKey] = useState<string | null>(null);

  useEffect(() => {
    const recipientIds = recipientKey ? recipientKey.split(",") : [];
    if (recipientIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      recipientIds.map(async (uid) => {
        const profile = await getUserProfile(uid);
        return [uid, profile?.upiId?.trim() || ""] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const [uid, upi] of entries) {
          if (upi) map[uid] = upi;
        }
        setUpiByUid(map);
      })
      .catch(() => {
        // Non-blocking: UPI lookup is optional
      });

    return () => {
      cancelled = true;
    };
  }, [recipientKey]);

  const buildSummaryText = () => {
    const lines = [
      `*${tripName} — Who Owes Whom*`,
      `Total Expenses: ${formatCurrency(totalSpentPaise, currency)}`,
      "",
    ];

    if (settlements.length === 0) {
      lines.push("Everyone is settled up!");
    } else {
      lines.push("Payments Needed:");
      for (const s of settlements) {
        const upi = upiByUid[s.toUid];
        lines.push(
          `• ${s.fromName} pays ${formatCurrency(s.amountPaise, currency)} to ${s.toName}${
            upi ? ` (UPI: ${upi})` : ""
          }`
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
      "Open WhatsApp to share this payment summary with your group?"
    );
    if (!ok) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(buildSummaryText())}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleMarkPaid = async (
    key: string,
    item: (typeof settlements)[number]
  ) => {
    if (!currentUser) return;
    const mode = payModeByKey[key] || "upi";
    const ok = window.confirm(
      `Mark as paid?\n\n${item.fromName} paid ${formatCurrency(
        item.amountPaise,
        currency
      )} to ${item.toName}.`
    );
    if (!ok) return;

    setSettlingKey(key);
    try {
      await recordSettlementPayment(
        tripId,
        {
          fromUid: item.fromUid,
          fromName: item.fromName,
          toUid: item.toUid,
          toName: item.toName,
          amountPaise: item.amountPaise,
          paymentMode: mode,
        },
        currentUser
      );
      toast.success("Payment recorded! Balances updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record payment.");
    } finally {
      setSettlingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Suggested Transfers */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Scale className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              Who Owes Whom (Settle Up)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pay your friend directly via GPay / PhonePe / Cash, then click{" "}
              <strong>Mark as Paid</strong> to clear the balance.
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
          <div className="mt-4 space-y-3">
            {settlements.map((item, idx) => {
              const key = `${item.fromUid}-${item.toUid}-${idx}`;
              const receiverUpi = upiByUid[item.toUid];
              const upiDeepLink =
                receiverUpi && currency === "INR"
                  ? `upi://pay?pa=${encodeURIComponent(receiverUpi)}&pn=${encodeURIComponent(
                      item.toName
                    )}&am=${fromMinorUnits(item.amountPaise).toFixed(2)}&cu=INR&tn=${encodeURIComponent(
                      `FriendsTrip: ${tripName}`
                    )}`
                  : null;

              return (
                <div
                  key={key}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
                    <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(item.amountPaise, currency)}
                    </span>
                  </div>

                  {/* How to pay + Mark as Paid */}
                  <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {receiverUpi ? (
                        <>
                          <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                            UPI: {receiverUpi}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(receiverUpi);
                              toast.success(`Copied ${item.toName}'s UPI ID!`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <Copy className="h-3 w-3" />
                            Copy UPI
                          </button>
                          {upiDeepLink ? (
                            <a
                              href={upiDeepLink}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                            >
                              <Smartphone className="h-3 w-3" />
                              Pay via UPI App
                            </a>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          Pay via GPay, PhonePe, Bank, or Cash (tip: {item.toName} can
                          add their UPI ID in Profile).
                        </span>
                      )}
                    </div>

                    {currentUser ? (
                      <div className="flex items-center gap-2">
                        <select
                          value={payModeByKey[key] || "upi"}
                          onChange={(e) =>
                            setPayModeByKey((prev) => ({
                              ...prev,
                              [key]: e.target.value as PaymentMode,
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          <option value="upi">UPI</option>
                          <option value="cash">Cash</option>
                          <option value="bank_transfer">Bank Transfer</option>
                        </select>
                        <button
                          type="button"
                          disabled={settlingKey === key}
                          onClick={() => handleMarkPaid(key, item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {settlingKey === key ? "Saving..." : "Mark as Paid"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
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
                <th className="px-5 py-3 font-semibold">Bills Paid</th>
                <th className="px-5 py-3 font-semibold">Fair Share</th>
                <th className="px-5 py-3 font-semibold">Remaining Balance</th>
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
