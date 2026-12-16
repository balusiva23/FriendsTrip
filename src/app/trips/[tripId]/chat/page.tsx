"use client";

import React from "react";
import { TripShell } from "@/components/trips/TripShell";
import { UpcomingPhaseCard } from "@/components/trips/UpcomingPhaseCard";

export default function TripChatPage() {
  return (
    <TripShell subtitle="Real-time group chat for trip members.">
      {({ trip }) => (
        <UpcomingPhaseCard
          phase="Coming in Phase 3"
          title="Trip Group Chat"
          description="Real-time Firestore group chat with replies, message editing, pinned messages, and unread tracking will be built in Phase 3."
          tripId={trip.id}
        />
      )}
    </TripShell>
  );
}
