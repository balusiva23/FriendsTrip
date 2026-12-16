import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { formatCurrency, fromMinorUnits } from "@/utils/currency";
import {
  computeContributionSummary,
  computeMemberBalances,
  computeMinimalSettlements,
  computeTotalSpentPaise,
  getCategoryLabel,
  getPaymentModeLabel,
} from "@/utils/finance";
import type {
  AgencyBooking,
  Contribution,
  CurrencyCode,
  Expense,
  Trip,
  TripMember,
} from "@/types";

export interface TripExportPayload {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  contributions: Contribution[];
  bookings: AgencyBooking[];
}

function pdfMoney(minorUnits: number, currency: CurrencyCode): string {
  const value = fromMinorUnits(minorUnits);
  const formatted = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: minorUnits % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: minorUnits % 100 !== 0 ? 2 : 0,
  }).format(value);
  return `${currency} ${formatted}`;
}

function safeFileSlug(name: string): string {
  return (name || "trip")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function exportTripToPdf(payload: TripExportPayload): void {
  const { trip, members, expenses, contributions, bookings } = payload;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 16;

  const ensureSpace = (needed = 12) => {
    if (y + needed > pageHeight - 15) {
      doc.addPage();
      y = 16;
    }
  };

  const writeHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(30, 58, 138);
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
  };

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(`FriendsTrip Report: ${trip.name}`, margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Destination: ${trip.destination} | Dates: ${trip.startDate} to ${trip.endDate} | Friends: ${members.length}`,
    margin,
    y
  );
  y += 5;
  doc.text(`Generated on: ${new Date().toLocaleString()}`, margin, y);
  y += 8;

  // 1. Summary
  const totalSpentPaise = computeTotalSpentPaise(expenses);
  const remainingPaise = trip.estimatedBudgetPaise - totalSpentPaise;
  const contribSummary = computeContributionSummary(members, contributions);

  writeHeading("1. Trip Financial Summary");
  const summaryRows = [
    `Estimated Budget: ${pdfMoney(trip.estimatedBudgetPaise, trip.currency)}`,
    `Total Expenses Spent: ${pdfMoney(totalSpentPaise, trip.currency)}`,
    `Remaining Budget: ${pdfMoney(remainingPaise, trip.currency)}`,
    `Confirmed Contributions Collected: ${pdfMoney(contribSummary.verifiedPaise, trip.currency)}`,
    `Unconfirmed Contributions: ${pdfMoney(contribSummary.pendingPaise, trip.currency)}`,
  ];
  for (const line of summaryRows) {
    ensureSpace(6);
    doc.text(line, margin, y);
    y += 5;
  }
  y += 4;

  // 2. Who Owes Whom
  const balances = computeMemberBalances(members, expenses);
  const settlements = computeMinimalSettlements(balances);
  writeHeading("2. Who Owes Whom (Settlement)");
  if (settlements.length === 0) {
    doc.text("Everyone is settled up.", margin, y);
    y += 6;
  } else {
    for (const s of settlements) {
      ensureSpace(6);
      doc.text(
        `- ${s.fromName} pays ${pdfMoney(s.amountPaise, trip.currency)} to ${s.toName}`,
        margin,
        y
      );
      y += 5;
    }
  }
  y += 4;

  // 3. Expenses
  const billExpenses = expenses.filter((e) => !e.isSettlement);
  writeHeading(`3. Expenses (${billExpenses.length})`);
  if (billExpenses.length === 0) {
    doc.text("No expenses recorded.", margin, y);
    y += 6;
  } else {
    for (const exp of billExpenses) {
      ensureSpace(8);
      const line = `${exp.date} | ${exp.title} (${getCategoryLabel(exp.category)}) | Paid by ${exp.paidByName}`;
      doc.text(line.slice(0, 78), margin, y);
      doc.text(pdfMoney(exp.amountPaise, trip.currency), pageWidth - margin, y, {
        align: "right",
      });
      y += 5;
    }
  }
  y += 4;

  // 4. Contributions
  writeHeading(`4. Member Contributions (${contributions.length})`);
  if (contributions.length === 0) {
    doc.text("No contributions recorded.", margin, y);
    y += 6;
  } else {
    for (const c of contributions) {
      ensureSpace(8);
      const line = `${c.paymentDate} | ${c.memberName} | ${getPaymentModeLabel(c.paymentMode)} | ${c.status.toUpperCase()}`;
      doc.text(line.slice(0, 78), margin, y);
      doc.text(pdfMoney(c.amountPaise, trip.currency), pageWidth - margin, y, {
        align: "right",
      });
      y += 5;
    }
  }
  y += 4;

  // 5. Agency Payments
  writeHeading(`5. Agency Payments (${bookings.length})`);
  if (bookings.length === 0) {
    doc.text("No agency bookings recorded.", margin, y);
    y += 6;
  } else {
    for (const b of bookings) {
      ensureSpace(10);
      const pending = Math.max(0, b.packageAmountPaise - b.advancePaidPaise);
      doc.text(
        `${b.agencyName} (Due: ${b.deadline}) | Status: ${b.status.toUpperCase()}`,
        margin,
        y
      );
      y += 4.5;
      doc.text(
        `Package: ${pdfMoney(b.packageAmountPaise, trip.currency)} | Paid: ${pdfMoney(b.advancePaidPaise, trip.currency)} | Pending: ${pdfMoney(pending, trip.currency)}`,
        margin + 3,
        y
      );
      y += 6;
    }
  }

  doc.save(`${safeFileSlug(trip.name)}-report.pdf`);
}

export async function exportTripToExcel(payload: TripExportPayload): Promise<void> {
  const { trip, members, expenses, contributions, bookings } = payload;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FriendsTrip";
  workbook.created = new Date();

  // Sheet 1: Expenses
  const expSheet = workbook.addWorksheet("Expenses");
  expSheet.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Title", key: "title", width: 28 },
    { header: "Category", key: "category", width: 20 },
    { header: "Paid By", key: "paidBy", width: 20 },
    { header: "Mode", key: "mode", width: 15 },
    { header: "Split Type", key: "splitType", width: 14 },
    { header: `Amount (${trip.currency})`, key: "amount", width: 16 },
    { header: "Notes", key: "notes", width: 30 },
  ];
  expSheet.getRow(1).font = { bold: true };
  const billExpenses = expenses.filter((e) => !e.isSettlement);
  for (const exp of billExpenses) {
    expSheet.addRow({
      date: exp.date,
      title: exp.title,
      category: getCategoryLabel(exp.category),
      paidBy: exp.paidByName,
      mode: getPaymentModeLabel(exp.paymentMode),
      splitType: exp.splitType,
      amount: fromMinorUnits(exp.amountPaise),
      notes: exp.notes || "",
    });
  }
  const totalSpentPaise = computeTotalSpentPaise(expenses);
  const expTotalRow = expSheet.addRow({
    date: "",
    title: "TOTAL EXPENSES",
    amount: fromMinorUnits(totalSpentPaise),
  });
  expTotalRow.font = { bold: true };

  // Sheet 2: Contributions
  const contribSheet = workbook.addWorksheet("Contributions");
  contribSheet.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Member", key: "member", width: 22 },
    { header: "Payment Mode", key: "mode", width: 16 },
    { header: "Status", key: "status", width: 14 },
    { header: `Amount (${trip.currency})`, key: "amount", width: 16 },
    { header: "Notes", key: "notes", width: 30 },
  ];
  contribSheet.getRow(1).font = { bold: true };
  for (const c of contributions) {
    contribSheet.addRow({
      date: c.paymentDate,
      member: c.memberName,
      mode: getPaymentModeLabel(c.paymentMode),
      status: c.status === "verified" ? "Confirmed" : "Waiting",
      amount: fromMinorUnits(c.amountPaise),
      notes: c.notes || "",
    });
  }

  // Sheet 3: Member Report
  const memberSheet = workbook.addWorksheet("Member Report");
  memberSheet.columns = [
    { header: "Friend", key: "name", width: 22 },
    { header: "Role", key: "role", width: 16 },
    { header: `Expenses Paid (${trip.currency})`, key: "paid", width: 20 },
    { header: `Fair Share (${trip.currency})`, key: "share", width: 20 },
    { header: `Net Balance (${trip.currency})`, key: "net", width: 20 },
    { header: `Confirmed Contributions (${trip.currency})`, key: "contrib", width: 24 },
  ];
  memberSheet.getRow(1).font = { bold: true };

  const balances = computeMemberBalances(members, expenses);
  const contribSummary = computeContributionSummary(members, contributions);
  const roleByUid = new Map(members.map((m) => [m.uid, m.role]));
  const contribByUid = new Map(
    contribSummary.memberBreakdown.map((m) => [m.uid, m.verifiedPaise])
  );

  for (const b of balances) {
    memberSheet.addRow({
      name: b.displayName,
      role: (roleByUid.get(b.uid) || "member").replace("_", " "),
      paid: fromMinorUnits(b.paidPaise),
      share: fromMinorUnits(b.sharePaise),
      net: fromMinorUnits(b.netPaise),
      contrib: fromMinorUnits(contribByUid.get(b.uid) ?? 0),
    });
  }

  // Sheet 4: Agency Payments
  const agencySheet = workbook.addWorksheet("Agency Payments");
  agencySheet.columns = [
    { header: "Agency Name", key: "agency", width: 26 },
    { header: "Deadline", key: "deadline", width: 14 },
    { header: "Status", key: "status", width: 12 },
    { header: `Package (${trip.currency})`, key: "pkg", width: 16 },
    { header: `Paid (${trip.currency})`, key: "paid", width: 16 },
    { header: `Pending (${trip.currency})`, key: "pending", width: 16 },
  ];
  agencySheet.getRow(1).font = { bold: true };
  for (const b of bookings) {
    agencySheet.addRow({
      agency: b.agencyName,
      deadline: b.deadline,
      status: b.status,
      pkg: fromMinorUnits(b.packageAmountPaise),
      paid: fromMinorUnits(b.advancePaidPaise),
      pending: fromMinorUnits(Math.max(0, b.packageAmountPaise - b.advancePaidPaise)),
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFileSlug(trip.name)}-report.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function buildTripWhatsAppExpenseSummary(payload: TripExportPayload): string {
  const { trip, members, expenses } = payload;
  const totalSpent = computeTotalSpentPaise(expenses);
  const remaining = trip.estimatedBudgetPaise - totalSpent;
  const balances = computeMemberBalances(members, expenses);
  const settlements = computeMinimalSettlements(balances);

  const lines = [
    `*${trip.name} — Expense Summary*`,
    `Budget: ${formatCurrency(trip.estimatedBudgetPaise, trip.currency)}`,
    `Spent: ${formatCurrency(totalSpent, trip.currency)}`,
    `Remaining: ${formatCurrency(remaining, trip.currency)}`,
    "",
  ];

  if (settlements.length === 0) {
    lines.push("Everyone is settled up!");
  } else {
    lines.push("*Who Owes Whom:*");
    for (const s of settlements) {
      lines.push(
        `• ${s.fromName} pays ${formatCurrency(s.amountPaise, trip.currency)} to ${s.toName}`
      );
    }
  }
  return lines.join("\n");
}
