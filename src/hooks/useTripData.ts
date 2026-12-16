"use client";

import { useEffect, useMemo, useState } from "react";
import {
  subscribeToTrip,
  subscribeToTripAnnouncements,
  subscribeToTripExpenses,
  subscribeToTripMembers,
} from "@/lib/firestore";
import type { Announcement, Expense, Trip, TripMember, TripRole } from "@/types";

export function useTripData(tripId: string, uid: string | undefined) {
  const activeKey = tripId && uid ? `${tripId}:${uid}` : "";
  const [state, setState] = useState<{
    key: string;
    trip: Trip | null;
    tripLoaded: boolean;
    members: TripMember[];
    membersLoaded: boolean;
    expenses: Expense[];
    announcements: Announcement[];
    error: string | null;
  }>({
    key: "",
    trip: null,
    tripLoaded: false,
    members: [],
    membersLoaded: false,
    expenses: [],
    announcements: [],
    error: null,
  });

  useEffect(() => {
    if (!activeKey) return;

    const unsubTrip = subscribeToTrip(
      tripId,
      (data) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                trip: null,
                tripLoaded: false,
                members: [],
                membersLoaded: false,
                expenses: [],
                announcements: [],
                error: null,
              }),
          trip: data,
          tripLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          tripLoaded: true,
          membersLoaded: true,
          error: err.message || "Failed to load trip details.",
        }));
      }
    );

    const unsubMembers = subscribeToTripMembers(
      tripId,
      (data) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                trip: null,
                tripLoaded: false,
                members: [],
                membersLoaded: false,
                expenses: [],
                announcements: [],
                error: null,
              }),
          members: data,
          membersLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          tripLoaded: true,
          membersLoaded: true,
          error: err.message || "Failed to load trip members.",
        }));
      }
    );

    const unsubExpenses = subscribeToTripExpenses(tripId, (expenses) => {
      setState((prev) => ({ ...prev, key: activeKey, expenses }));
    });
    const unsubAnnouncements = subscribeToTripAnnouncements(tripId, (announcements) => {
      setState((prev) => ({ ...prev, key: activeKey, announcements }));
    });

    return () => {
      unsubTrip();
      unsubMembers();
      unsubExpenses();
      unsubAnnouncements();
    };
  }, [activeKey, tripId]);

  const isCurrent = Boolean(activeKey) && state.key === activeKey;
  const members = useMemo(
    () => (isCurrent ? state.members : []),
    [isCurrent, state.members]
  );

  const myMember = useMemo(
    () => members.find((m) => m.uid === uid) ?? null,
    [members, uid]
  );

  const myRole: TripRole | null = myMember?.role ?? null;
  const isPrimaryAdmin = myRole === "primary_admin";
  const isTripAdmin = myRole === "primary_admin" || myRole === "co_admin";
  const loading = Boolean(activeKey) && (!isCurrent || !state.tripLoaded || !state.membersLoaded);

  return {
    trip: isCurrent ? state.trip : null,
    members,
    expenses: isCurrent ? state.expenses : [],
    announcements: isCurrent ? state.announcements : [],
    myMember,
    myRole,
    isPrimaryAdmin,
    isTripAdmin,
    loading,
    error: isCurrent ? state.error : null,
  };
}
