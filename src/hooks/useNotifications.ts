"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
} from "@/lib/firestore";
import type { AppNotification } from "@/types";

export function useNotifications(uid: string | undefined) {
  const [state, setState] = useState<{
    uid: string | undefined;
    items: AppNotification[];
    error: string | null;
  }>({ uid: undefined, items: [], error: null });

  useEffect(() => {
    if (!uid) return;

    const unsubscribe = subscribeToNotifications(
      uid,
      (items) => {
        setState({ uid, items, error: null });
      },
      (err) => {
        setState({
          uid,
          items: [],
          error: err.message || "Failed to load notifications.",
        });
      }
    );

    return () => unsubscribe();
  }, [uid]);

  const isCurrent = Boolean(uid) && state.uid === uid;
  const notifications = useMemo(
    () => (isCurrent ? state.items : []),
    [isCurrent, state.items]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const markRead = useCallback(
    async (notificationId: string) => {
      if (!uid) return;
      await markNotificationRead(uid, notificationId);
    },
    [uid]
  );

  const markAllRead = useCallback(async () => {
    if (!uid) return;
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    await markAllNotificationsRead(uid, unreadIds);
  }, [uid, notifications]);

  return {
    notifications,
    unreadCount,
    loading: Boolean(uid) && !isCurrent,
    error: isCurrent ? state.error : null,
    markRead,
    markAllRead,
  };
}
