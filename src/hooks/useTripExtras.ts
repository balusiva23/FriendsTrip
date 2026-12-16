"use client";

import { useEffect, useState } from "react";
import {
  subscribeToTripDocuments,
  subscribeToTripNotes,
  subscribeToTripReminders,
} from "@/lib/firestore";
import type { Reminder, TripDocument, TripNote } from "@/types";

export function useTripExtras(tripId: string, enabled: boolean) {
  const activeKey = tripId && enabled ? tripId : "";
  const [state, setState] = useState<{
    key: string;
    documents: TripDocument[];
    docsLoaded: boolean;
    notes: TripNote[];
    notesLoaded: boolean;
    reminders: Reminder[];
    remindersLoaded: boolean;
    error: string | null;
  }>({
    key: "",
    documents: [],
    docsLoaded: false,
    notes: [],
    notesLoaded: false,
    reminders: [],
    remindersLoaded: false,
    error: null,
  });

  useEffect(() => {
    if (!activeKey) return;

    const unsubDocs = subscribeToTripDocuments(
      tripId,
      (documents) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                documents: [],
                docsLoaded: false,
                notes: [],
                notesLoaded: false,
                reminders: [],
                remindersLoaded: false,
                error: null,
              }),
          documents,
          docsLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          docsLoaded: true,
          notesLoaded: true,
          remindersLoaded: true,
          error: err.message || "Failed to load documents.",
        }));
      }
    );

    const unsubNotes = subscribeToTripNotes(
      tripId,
      (notes) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                documents: [],
                docsLoaded: false,
                notes: [],
                notesLoaded: false,
                reminders: [],
                remindersLoaded: false,
                error: null,
              }),
          notes,
          notesLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          docsLoaded: true,
          notesLoaded: true,
          remindersLoaded: true,
          error: err.message || "Failed to load notes.",
        }));
      }
    );

    const unsubReminders = subscribeToTripReminders(
      tripId,
      (reminders) => {
        setState((prev) => ({
          ...(prev.key === activeKey
            ? prev
            : {
                key: activeKey,
                documents: [],
                docsLoaded: false,
                notes: [],
                notesLoaded: false,
                reminders: [],
                remindersLoaded: false,
                error: null,
              }),
          reminders,
          remindersLoaded: true,
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          key: activeKey,
          docsLoaded: true,
          notesLoaded: true,
          remindersLoaded: true,
          error: err.message || "Failed to load reminders.",
        }));
      }
    );

    return () => {
      unsubDocs();
      unsubNotes();
      unsubReminders();
    };
  }, [activeKey, tripId]);

  const isCurrent = Boolean(activeKey) && state.key === activeKey;
  return {
    documents: isCurrent ? state.documents : [],
    notes: isCurrent ? state.notes : [],
    reminders: isCurrent ? state.reminders : [],
    loading:
      Boolean(activeKey) &&
      (!isCurrent || !state.docsLoaded || !state.notesLoaded || !state.remindersLoaded),
    error: isCurrent ? state.error : null,
  };
}
