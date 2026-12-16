"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripExpensesPage() {
  return (
    <TripShell subtitle="Expense tracker, split methods, and settlement calculator.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 2"
          title="Expenses & Final Settlement"
          description="Full integer-paise expense tracking, equal/selected/custom splits, edit history, charts, and minimized settlement suggestions will be built in Phase 2."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
