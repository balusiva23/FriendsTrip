"use client";

import React, { useState } from "react";
import { Calculator, Delete, Divide, Equal, HandCoins, Users } from "lucide-react";
import { formatCurrency, toMinorUnits } from "@/utils/currency";
import type { CurrencyCode } from "@/types";

function safeEvaluateExpression(expr: string): string {
  const sanitized = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (!sanitized || !/^[0-9+\-*/.%()]+$/.test(sanitized)) return "Error";

  try {
    // Simple shunting-yard / recursive descent parser without eval()
    const tokens = sanitized.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
    if (!tokens) return "Error";

    let pos = 0;
    const parseExpr = (): number => {
      let left = parseTerm();
      while (tokens[pos] === "+" || tokens[pos] === "-") {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parseFactor();
      while (tokens[pos] === "*" || tokens[pos] === "/") {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === "/") {
          if (right === 0) throw new Error("Div0");
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    };

    const parseFactor = (): number => {
      const token = tokens[pos];
      if (token === "(") {
        pos++;
        const val = parseExpr();
        pos++;
        return val;
      }
      if (token === "-") {
        pos++;
        return -parseFactor();
      }
      pos++;
      const num = Number(token);
      if (!Number.isFinite(num)) throw new Error("NaN");
      return num;
    };

    const result = parseExpr();
    if (!Number.isFinite(result) || pos < tokens.length) return "Error";
    return Number(result.toFixed(4)).toString();
  } catch {
    return "Error";
  }
}

export function TripCalculator({
  currency,
  defaultFriendsCount,
  defaultBudgetPaise,
}: {
  currency: CurrencyCode;
  defaultFriendsCount: number;
  defaultBudgetPaise: number;
}) {
  // 1. Basic calculator
  const [display, setDisplay] = useState("0");

  const pressKey = (key: string) => {
    if (key === "C") {
      setDisplay("0");
      return;
    }
    if (key === "DEL") {
      setDisplay((prev) => (prev.length <= 1 || prev === "Error" ? "0" : prev.slice(0, -1)));
      return;
    }
    if (key === "=") {
      setDisplay(safeEvaluateExpression(display));
      return;
    }
    setDisplay((prev) => (prev === "0" || prev === "Error" ? key : prev + key));
  };

  // 2. Per-person budget calculator
  const [totalTripCost, setTotalTripCost] = useState(
    String(Math.round(defaultBudgetPaise / 100) || 30000)
  );
  const [friendsBudgetCount, setFriendsBudgetCount] = useState(
    String(Math.max(1, defaultFriendsCount))
  );
  const perPersonBudgetPaise =
    Number(friendsBudgetCount) > 0
      ? Math.round(toMinorUnits(totalTripCost) / Number(friendsBudgetCount))
      : 0;

  // 3. Quick Expense Split calculator
  const [billAmount, setBillAmount] = useState("1500");
  const [taxTipPercent, setTaxTipPercent] = useState("0");
  const [splitFriendsCount, setSplitFriendsCount] = useState(
    String(Math.max(1, defaultFriendsCount))
  );
  const billTotalWithTaxPaise = Math.round(
    toMinorUnits(billAmount) * (1 + Math.max(0, Number(taxTipPercent) || 0) / 100)
  );
  const perFriendBillPaise =
    Number(splitFriendsCount) > 0
      ? Math.round(billTotalWithTaxPaise / Number(splitFriendsCount))
      : 0;

  // 4. Contribution calculator
  const [targetFund, setTargetFund] = useState("20000");
  const [contribFriends, setContribFriends] = useState(
    String(Math.max(1, defaultFriendsCount))
  );
  const [alreadyPaid, setAlreadyPaid] = useState("2000");
  const targetPerPersonPaise =
    Number(contribFriends) > 0
      ? Math.round(toMinorUnits(targetFund) / Number(contribFriends))
      : 0;
  const remainingContribPaise = targetPerPersonPaise - toMinorUnits(alreadyPaid);

  const keypad = [
    ["7", "8", "9", "÷"],
    ["4", "5", "6", "×"],
    ["1", "2", "3", "-"],
    ["0", ".", "=", "+"],
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* 1. Basic Calculator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Calculator className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          Basic Calculator
        </h3>
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right font-mono text-2xl font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
          {display}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => pressKey("C")}
            className="col-span-2 rounded-xl bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => pressKey("DEL")}
            className="col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            <Delete className="h-3.5 w-3.5" />
            Backspace
          </button>
          {keypad.flat().map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => pressKey(key)}
              className={`rounded-xl py-3 text-sm font-bold transition ${
                key === "="
                  ? "bg-blue-900 text-white hover:bg-blue-800 dark:bg-blue-600"
                  : ["+", "-", "×", "÷"].includes(key)
                  ? "bg-blue-50 text-blue-900 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300"
                  : "border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              }`}
            >
              {key === "=" ? <Equal className="mx-auto h-4 w-4" /> : key}
            </button>
          ))}
        </div>
      </div>

      {/* Trip Finance Calculators */}
      <div className="space-y-4">
        {/* 2. Per-Person Budget */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Users className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Per-Person Budget Calculator
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Trip Budget ({currency})
              </label>
              <input
                type="number"
                min="0"
                value={totalTripCost}
                onChange={(e) => setTotalTripCost(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Number of Friends
              </label>
              <input
                type="number"
                min="1"
                value={friendsBudgetCount}
                onChange={(e) => setFriendsBudgetCount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Estimated cost per friend:{" "}
            <strong className="text-sm text-blue-800 dark:text-blue-300">
              {formatCurrency(perPersonBudgetPaise, currency)}
            </strong>
          </p>
        </div>

        {/* 3. Expense Split */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Divide className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Quick Bill Split Calculator
          </h3>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Bill ({currency})
              </label>
              <input
                type="number"
                min="0"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tax/Tip (%)
              </label>
              <input
                type="number"
                min="0"
                value={taxTipPercent}
                onChange={(e) => setTaxTipPercent(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Friends
              </label>
              <input
                type="number"
                min="1"
                value={splitFriendsCount}
                onChange={(e) => setSplitFriendsCount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Total {formatCurrency(billTotalWithTaxPaise, currency)} →{" "}
            <strong className="text-sm text-blue-800 dark:text-blue-300">
              {formatCurrency(perFriendBillPaise, currency)} each
            </strong>
          </p>
        </div>

        {/* 4. Contribution Calculator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <HandCoins className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            Contribution Calculator
          </h3>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Target Pool
              </label>
              <input
                type="number"
                min="0"
                value={targetFund}
                onChange={(e) => setTargetFund(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Friends
              </label>
              <input
                type="number"
                min="1"
                value={contribFriends}
                onChange={(e) => setContribFriends(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Paid So Far
              </label>
              <input
                type="number"
                min="0"
                value={alreadyPaid}
                onChange={(e) => setAlreadyPaid(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            Share: <strong>{formatCurrency(targetPerPersonPaise, currency)}</strong> •{" "}
            {remainingContribPaise >= 0 ? (
              <span className="font-bold text-amber-600 dark:text-amber-400">
                Still due: {formatCurrency(remainingContribPaise, currency)}
              </span>
            ) : (
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                Extra paid: {formatCurrency(-remainingContribPaise, currency)}
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
