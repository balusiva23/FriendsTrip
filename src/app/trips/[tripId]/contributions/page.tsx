"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripContributionsPage() {
  return (
    <TripShell subtitle="Member contributions and agency payment tracker.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 2"
          title="Contributions & Agency Tracker"
          description="Track member advance contributions separately from expenses, verify payments, and manage multi-installment agency bookings in Phase 2."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
