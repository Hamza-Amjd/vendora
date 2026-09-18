"use client";

import { useCallback, useEffect, useState } from "react";

const POLL_INTERVAL_MS = 45_000;

/** Polls the unread notification count. No websockets/SSE in this app, so a
 *  cheap interval is the simplest way to keep an open dashboard tab fresh. */
export function useUnreadNotificationCount() {
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/unread-count");
      if (!res.ok) return;
      const data = await res.json();
      setCount(data.count ?? 0);
    } catch {
      // Silent - a missed poll just retries on the next interval.
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { count, refresh };
}
