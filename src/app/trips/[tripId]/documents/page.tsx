"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripDocumentsPage() {
  return (
    <TripShell subtitle="Tickets, hotel confirmations, and receipts.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 4"
          title="Documents & Tickets"
          description="Categorized flight/train/bus tickets, hotel confirmations, and receipts (using ₹0-friendly document links and local exports) will be built in Phase 4."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
