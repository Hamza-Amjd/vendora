"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import { getPusherClient } from "@/lib/pusher/client";
import { tenantNotificationChannel } from "@/lib/pusher/channel";
import type { NotificationItem } from "@/lib/notification-grouping";

// Realtime (Pusher) is the primary path; this is only a safety net for a
// dropped/failed Pusher connection, so it can be slow.
const FALLBACK_POLL_MS = 5 * 60 * 1000;

export function useNotificationStream(tenantSlug: string | null) {
  const [count, setCount] = useState(0);
  const [lastEvent, setLastEvent] = useState<NotificationItem | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/unread-count");
      if (!res.ok) return;
      const data = await res.json();
      setCount(data.count ?? 0);
    } catch {
      // Silent - next poll/event retries.
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, FALLBACK_POLL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    if (!tenantSlug) return;

    const pusher = getPusherClient();
    const channelName = tenantNotificationChannel(tenantSlug);
    const channel = pusher.subscribe(channelName);

    const handleNewNotification = (data: NotificationItem) => {
      setLastEvent(data);
      setCount((current) => current + 1);
      toast(data.title, { icon: "🔔" });
    };

    channel.bind("notification:new", handleNewNotification);

    return () => {
      channel.unbind("notification:new", handleNewNotification);
      pusher.unsubscribe(channelName);
    };
  }, [tenantSlug]);

  return { count, lastEvent, refresh };
}
