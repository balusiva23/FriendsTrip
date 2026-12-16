import { z } from "zod";
import type {
  AgencyBooking,
  Announcement,
  Contribution,
  Expense,
  Reminder,
  Trip,
  TripDocument,
  TripMember,
  TripNote,
} from "@/types";

export const tripBackupSchema = z.object({
  backupVersion: z.literal(1),
  exportedAt: z.string(),
  trip: z.object({
    name: z.string().min(1),
    destination: z.string().min(1),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    description: z.string().optional().default(""),
    coverImage: z.string().optional().default(""),
    currency: z.enum(["INR", "USD", "EUR", "GBP", "THB", "AED", "SGD"]),
    estimatedBudgetPaise: z.number().int().nonnegative(),
  }),
  members: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  expenses: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  contributions: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  agencyBookings: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  announcements: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  documents: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  notes: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  reminders: z.array(z.record(z.string(), z.unknown())).optional().default([]),
});

export type TripBackupPayload = {
  backupVersion: 1;
  exportedAt: string;
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  contributions: Contribution[];
  agencyBookings: AgencyBooking[];
  announcements: Announcement[];
  documents: TripDocument[];
  notes: TripNote[];
  reminders: Reminder[];
};

export function buildTripBackupPayload(data: {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  contributions: Contribution[];
  agencyBookings: AgencyBooking[];
  announcements: Announcement[];
  documents: TripDocument[];
  notes: TripNote[];
  reminders: Reminder[];
}): TripBackupPayload {
  return {
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export function downloadTripBackupJson(payload: TripBackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const slug = payload.trip.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "trip"}-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function parseAndValidateTripBackup(rawText: string):
  | { valid: true; data: z.infer<typeof tripBackupSchema> }
  | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(rawText);
    const result = tripBackupSchema.safeParse(parsed);
    if (!result.success) {
      return {
        valid: false,
        error: result.error.issues[0]?.message || "Invalid backup file structure.",
      };
    }
    return { valid: true, data: result.data };
  } catch {
    return { valid: false, error: "File is not valid JSON." };
  }
}
