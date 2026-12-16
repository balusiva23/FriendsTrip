"use client";

import { useEffect, useState } from "react";
import { subscribeToMyTrips } from "@/lib/firestore";
import type { Trip } from "@/types";

export function useTrips(uid: string | undefined) {
  const [state, setState] = useState<{
    uid: string | undefined;
    trips: Trip[];
    error: string | null;
  }>({ uid: undefined, trips: [], error: null });

  useEffect(() => {
    if (!uid) return;

    const unsubscribe = subscribeToMyTrips(
      uid,
      (data) => {
        setState({ uid, trips: data, error: null });
      },
      (err) => {
        setState({ uid, trips: [], error: err.message || "Could not load your trips." });
      }
    );

    return () => unsubscribe();
  }, [uid]);

  const isCurrent = Boolean(uid) && state.uid === uid;
  return {
    trips: isCurrent ? state.trips : [],
    loading: Boolean(uid) && !isCurrent,
    error: isCurrent ? state.error : null,
  };
}
