"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripUpdatesPage() {
  return (
    <TripShell subtitle="Important trip announcements and read receipts.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 3"
          title="Important Announcements"
          description="Admin/Co-Admin announcements for confirmed tickets, hotel bookings, payment deadlines, and pinned alerts will be built in Phase 3."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
