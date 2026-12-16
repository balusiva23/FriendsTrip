import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

export interface TripCountdownInfo {
  status: "upcoming" | "ongoing" | "completed";
  daysLeft: number;
  durationDays: number;
  currentDay: number;
  label: string;
}

export function parseTripDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  return isValid(parsed) ? parsed : null;
}

export function formatDisplayDate(dateStr: string): string {
  const parsed = parseTripDate(dateStr);
  if (!parsed) return dateStr || "TBD";
  return format(parsed, "dd MMM yyyy");
}

export function getTripCountdown(
  startDateStr: string,
  endDateStr: string,
  referenceDate: Date = new Date()
): TripCountdownInfo {
  const start = parseTripDate(startDateStr);
  const end = parseTripDate(endDateStr);

  if (!start || !end) {
    return {
      status: "upcoming",
      daysLeft: 0,
      durationDays: 1,
      currentDay: 0,
      label: "Dates TBD",
    };
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const durationDays = Math.max(1, differenceInCalendarDays(end, start) + 1);
  const daysToStart = differenceInCalendarDays(start, today);
  const daysToEnd = differenceInCalendarDays(end, today);

  if (daysToStart > 0) {
    return {
      status: "upcoming",
      daysLeft: daysToStart,
      durationDays,
      currentDay: 0,
      label: daysToStart === 1 ? "1 DAY LEFT" : `${daysToStart} DAYS LEFT`,
    };
  }

  if (daysToEnd >= 0) {
    const currentDay = Math.max(1, differenceInCalendarDays(today, start) + 1);
    return {
      status: "ongoing",
      daysLeft: 0,
      durationDays,
      currentDay,
      label: `ONGOING • DAY ${currentDay} OF ${durationDays}`,
    };
  }

  return {
    status: "completed",
    daysLeft: 0,
    durationDays,
    currentDay: durationDays,
    label: "COMPLETED",
  };
}
