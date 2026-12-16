"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  FileSpreadsheet,
  FileText,
  HardDriveDownload,
  MessageCircle,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTripContributions } from "@/hooks/useTripContributions";
import { useTripExtras } from "@/hooks/useTripExtras";
import { restoreTripFromBackup } from "@/lib/firestore";
import {
  buildTripBackupPayload,
  downloadTripBackupJson,
  parseAndValidateTripBackup,
} from "@/utils/backup";
import {
  buildTripWhatsAppExpenseSummary,
  exportTripToExcel,
  exportTripToPdf,
} from "@/utils/exports";
import type { Announcement, Expense, Trip, TripMember } from "@/types";

export function TripExportsAndBackup({
  trip,
  members,
  expenses,
  announcements,
}: {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  announcements: Announcement[];
}) {
  const router = useRouter();
  const { userProfile } = useAuth();
  const { contributions, bookings } = useTripContributions(trip.id, true);
  const { documents, notes, reminders } = useTripExtras(trip.id, true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleExportPdf = () => {
    try {
      exportTripToPdf({ trip, members, expenses, contributions, bookings });
      toast.success("PDF report downloaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export PDF.");
    }
  };

  const handleExportExcel = async () => {
    try {
      await exportTripToExcel({ trip, members, expenses, contributions, bookings });
      toast.success("Excel workbook downloaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export Excel.");
    }
  };

  const handleWhatsAppSummary = () => {
    const text = buildTripWhatsAppExpenseSummary({
      trip,
      members,
      expenses,
      contributions,
      bookings,
    });
    if (!window.confirm("Open WhatsApp to share this trip expense summary?")) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleDownloadJsonBackup = () => {
    const payload = buildTripBackupPayload({
      trip,
      members,
      expenses,
      contributions,
      agencyBookings: bookings,
      announcements,
      documents,
      notes,
      reminders,
    });
    downloadTripBackupJson(payload);
    toast.success("Manual JSON backup downloaded!");
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userProfile) return;

    const text = await file.text();
    const parsed = parseAndValidateTripBackup(text);
    if (!parsed.valid) {
      toast.error(parsed.error);
      return;
    }

    const { data } = parsed;
    const confirmed = window.confirm(
      `Restore "${data.trip.name}" as a new private trip?\n\n` +
        `Included items:\n` +
        `• Expenses: ${data.expenses.length}\n` +
        `• Contributions: ${data.contributions.length}\n` +
        `• Agency Bookings: ${data.agencyBookings.length}\n` +
        `• Notes: ${data.notes.length}\n` +
        `• Reminders: ${data.reminders.length}\n` +
        `• Shared Document Links: ${data.documents.filter((d) => d.storageMode !== "local_only").length}\n\n` +
        `Note: Existing trips will not be overwritten.`
    );
    if (!confirmed) return;

    setRestoring(true);
    try {
      const { tripId } = await restoreTripFromBackup(data, userProfile);
      toast.success("Backup restored as a new private trip!");
      router.push(`/trips/${tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore backup.");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <Download className="h-4 w-4 text-blue-700 dark:text-blue-400" />
        Export Reports & Manual Backup
      </h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Download PDF/Excel reports or save a manual JSON backup. (Automatic cloud
        backups are not enabled on the ₹0 Spark plan; any local-only device files in
        Documents should be downloaded separately.)
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleExportPdf}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
        >
          <FileText className="h-3.5 w-3.5" />
          Export PDF
        </button>
        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
          Export Excel (.xlsx)
        </button>
        <button
          type="button"
          onClick={handleWhatsAppSummary}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Share Summary on WhatsApp
        </button>
        <button
          type="button"
          onClick={handleDownloadJsonBackup}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
        >
          <HardDriveDownload className="h-3.5 w-3.5 text-blue-700" />
          Download JSON Backup
        </button>
        <button
          type="button"
          disabled={restoring}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
        >
          <Upload className="h-3.5 w-3.5" />
          {restoring ? "Restoring..." : "Restore Backup (.json)"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleRestoreFile}
          className="hidden"
        />
      </div>
    </div>
  );
}
