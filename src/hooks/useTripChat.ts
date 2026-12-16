"use client";

import { useEffect, useState } from "react";
import { subscribeToTripMessages } from "@/lib/firestore";
import type { ChatMessage } from "@/types";

export function useTripChat(tripId: string, enabled: boolean) {
  const activeKey = tripId && enabled ? tripId : "";
  const [state, setState] = useState<{
    key: string;
    messages: ChatMessage[];
    error: string | null;
  }>({
    key: "",
    messages: [],
    error: null,
  });

  useEffect(() => {
    if (!activeKey) return;

    const unsub = subscribeToTripMessages(
      tripId,
      (messages) => {
        setState({ key: activeKey, messages, error: null });
      },
      (err) => {
        setState({
          key: activeKey,
          messages: [],
          error: err.message || "Could not load chat messages.",
        });
      }
    );

    return () => unsub();
  }, [activeKey, tripId]);

  const isCurrent = Boolean(activeKey) && state.key === activeKey;
  return {
    messages: isCurrent ? state.messages : [],
    loading: Boolean(activeKey) && !isCurrent,
    error: isCurrent ? state.error : null,
  };
}
