"use client";

import { useEffect, useState } from "react";
import {
  subscribeToAgencyBookings,
  subscribeToTripContributions,
} from "@/lib/firestore";
import type { AgencyBooking, Contribution } from "@/types";

export function useTripContributions(tripId: string, enabled: boolean) {
  const activeKey = tripId && enabled ? tripId : "";
  const [state, setState] = useState<{
    key: string;
    contributions: Contribution[];
    contribLoaded: boolean;
    bookings: AgencyBooking[];
    bookingsLoaded: boolean;
    error: string | null;
  }>({
    key: "",
    contributions: [],
    contribLoaded: false,
    bookings: [],
    bookingsLoaded: false,
    error: null,
  });

  useEffect(() => {
    if (!activeKey) return;

    const unsubContrib = subscribeToTripContributions(
      tripId,
      (data) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                contributions: [],
                contribLoaded: false,
                bookings: [],
                bookingsLoaded: false,
                error: null,
              }),
          contributions: data,
          contribLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          contribLoaded: true,
          bookingsLoaded: true,
          error: err.message || "Could not load contributions.",
        }));
      }
    );

    const unsubBookings = subscribeToAgencyBookings(
      tripId,
      (data) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                contributions: [],
                contribLoaded: false,
                bookings: [],
                bookingsLoaded: false,
                error: null,
              }),
          bookings: data,
          bookingsLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          contribLoaded: true,
          bookingsLoaded: true,
          error: err.message || "Could not load agency bookings.",
        }));
      }
    );

    return () => {
      unsubContrib();
      unsubBookings();
    };
  }, [activeKey, tripId]);

  const isCurrent = Boolean(activeKey) && state.key === activeKey;
  return {
    contributions: isCurrent ? state.contributions : [],
    bookings: isCurrent ? state.bookings : [],
    loading: Boolean(activeKey) && (!isCurrent || !state.contribLoaded || !state.bookingsLoaded),
    error: isCurrent ? state.error : null,
  };
}
