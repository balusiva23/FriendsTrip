import type {
  Contribution,
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  PaymentMode,
  TripMember,
} from "@/types";

export const EXPENSE_CATEGORIES: Array<{
  value: ExpenseCategory;
  label: string;
  color: string;
}> = [
  { value: "flight_tickets", label: "Flight Tickets", color: "#1d4ed8" },
  { value: "train_tickets", label: "Train Tickets", color: "#2563eb" },
  { value: "bus_tickets", label: "Bus Tickets", color: "#0284c7" },
  { value: "cab_transport", label: "Cab & Transport", color: "#0d9488" },
  { value: "hotel", label: "Hotel", color: "#4f46e5" },
  { value: "food", label: "Food", color: "#f59e0b" },
  { value: "activities", label: "Activities", color: "#10b981" },
  { value: "agency_package", label: "Agency / Package", color: "#7c3aed" },
  { value: "shopping", label: "Shopping", color: "#ec4899" },
  { value: "miscellaneous", label: "Miscellaneous", color: "#64748b" },
];

export const PAYMENT_MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: "upi", label: "UPI" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "other", label: "Other" },
];

export function getCategoryLabel(category: ExpenseCategory): string {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === category)?.label || "Miscellaneous"
  );
}

export function getPaymentModeLabel(mode: PaymentMode): string {
  return PAYMENT_MODES.find((m) => m.value === mode)?.label || "Other";
}

/**
 * Splits an integer minor-unit amount (paise) equally across memberIds.
 * Remainder paise are distributed 1 paisa each to the first N members so the sum is exact.
 */
export function computeEqualSplits(
  totalPaise: number,
  memberIds: string[]
): ExpenseSplit[] {
  const uniqueIds = Array.from(new Set(memberIds)).filter(Boolean);
  if (uniqueIds.length === 0 || totalPaise <= 0) return [];

  const base = Math.floor(totalPaise / uniqueIds.length);
  const remainder = totalPaise % uniqueIds.length;

  return uniqueIds.map((uid, idx) => ({
    uid,
    amountPaise: base + (idx < remainder ? 1 : 0),
  }));
}

export interface MemberFinancialBalance {
  uid: string;
  displayName: string;
  paidPaise: number;
  sharePaise: number;
  settlementNetPaise: number;
  netPaise: number; // > 0 => should receive; < 0 => owes
}

export interface SettlementTransfer {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amountPaise: number;
}

export function computeTotalSpentPaise(expenses: Expense[]): number {
  return expenses
    .filter((e) => !e.isSettlement)
    .reduce((sum, e) => sum + (e.amountPaise || 0), 0);
}

export function computeMemberBalances(
  members: TripMember[],
  expenses: Expense[]
): MemberFinancialBalance[] {
  const map = new Map<string, MemberFinancialBalance>();

  for (const m of members) {
    map.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      paidPaise: 0,
      sharePaise: 0,
      settlementNetPaise: 0,
      netPaise: 0,
    });
  }

  for (const exp of expenses) {
    if (!map.has(exp.paidBy)) {
      map.set(exp.paidBy, {
        uid: exp.paidBy,
        displayName: exp.paidByName || "Former Member",
        paidPaise: 0,
        sharePaise: 0,
        settlementNetPaise: 0,
        netPaise: 0,
      });
    }
    const payer = map.get(exp.paidBy)!;
    if (exp.isSettlement) {
      payer.settlementNetPaise += exp.amountPaise;
    } else {
      payer.paidPaise += exp.amountPaise;
    }

    for (const split of exp.splits || []) {
      if (!map.has(split.uid)) {
        map.set(split.uid, {
          uid: split.uid,
          displayName: "Former Member",
          paidPaise: 0,
          sharePaise: 0,
          settlementNetPaise: 0,
          netPaise: 0,
        });
      }
      const participant = map.get(split.uid)!;
      if (exp.isSettlement) {
        participant.settlementNetPaise -= split.amountPaise;
      } else {
        participant.sharePaise += split.amountPaise;
      }
    }
  }

  const result: MemberFinancialBalance[] = [];
  for (const entry of map.values()) {
    result.push({
      ...entry,
      netPaise: entry.paidPaise - entry.sharePaise + entry.settlementNetPaise,
    });
  }

  return result.sort((a, b) => b.netPaise - a.netPaise);
}

/**
 * Computes simplified settlement transfers using greedy largest-creditor/largest-debtor matching.
 * Operates strictly on integer minor units (paise).
 */
export function computeMinimalSettlements(
  balances: MemberFinancialBalance[]
): SettlementTransfer[] {
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ uid: b.uid, name: b.displayName, amount: b.netPaise }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ uid: b.uid, name: b.displayName, amount: -b.netPaise }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        fromUid: debtor.uid,
        fromName: debtor.name,
        toUid: creditor.uid,
        toName: creditor.name,
        amountPaise: transferAmount,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return transfers;
}

export function computeCategoryTotals(expenses: Expense[]) {
  const totals = new Map<ExpenseCategory, number>();
  for (const cat of EXPENSE_CATEGORIES) {
    totals.set(cat.value, 0);
  }
  for (const exp of expenses) {
    if (exp.isSettlement) continue;
    totals.set(exp.category, (totals.get(exp.category) ?? 0) + exp.amountPaise);
  }

  return EXPENSE_CATEGORIES.map((cat) => ({
    category: cat.value,
    label: cat.label,
    color: cat.color,
    amountPaise: totals.get(cat.value) ?? 0,
  })).filter((row) => row.amountPaise > 0);
}

export function computeContributionSummary(
  members: TripMember[],
  contributions: Contribution[]
) {
  let verifiedPaise = 0;
  let pendingPaise = 0;
  const byMember = new Map<
    string,
    { uid: string; displayName: string; verifiedPaise: number; pendingPaise: number }
  >();

  for (const m of members) {
    byMember.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      verifiedPaise: 0,
      pendingPaise: 0,
    });
  }

  for (const c of contributions) {
    if (!byMember.has(c.memberId)) {
      byMember.set(c.memberId, {
        uid: c.memberId,
        displayName: c.memberName,
        verifiedPaise: 0,
        pendingPaise: 0,
      });
    }
    const row = byMember.get(c.memberId)!;
    if (c.status === "verified") {
      verifiedPaise += c.amountPaise;
      row.verifiedPaise += c.amountPaise;
    } else {
      pendingPaise += c.amountPaise;
      row.pendingPaise += c.amountPaise;
    }
  }

  return {
    verifiedPaise,
    pendingPaise,
    totalCollectedPaise: verifiedPaise + pendingPaise,
    memberBreakdown: Array.from(byMember.values()),
  };
}
