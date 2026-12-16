"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripNotesPage() {
  return (
    <TripShell subtitle="Packing lists, travel notes, reminders, and trip calculator.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 4"
          title="Notes, Reminders & Calculator"
          description="Shared packing lists, emergency contacts, custom reminders, and the built-in per-person/split calculator will be built in Phase 4."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
