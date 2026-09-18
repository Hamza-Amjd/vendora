"use client";

import { createContext, useContext, useEffect } from "react";

import { useNotificationStream } from "@/lib/hooks/useNotificationStream";
import type { NotificationItem } from "@/lib/notification-grouping";

type NotificationStreamValue = {
  count: number;
  lastEvent: NotificationItem | null;
  refresh: () => void;
};

const NotificationStreamContext = createContext<NotificationStreamValue>({
  count: 0,
  lastEvent: null,
  refresh: () => {},
});

/**
 * Mounted once per dashboard layout, above both places NotificationBell
 * renders (desktop sidebar + mobile top bar) - this is what makes a single
 * live event produce exactly one toast and one badge update instead of one
 * per mounted bell.
 */
export function NotificationStreamProvider({
  tenantSlug,
  children,
}: {
  tenantSlug?: string;
  children: React.ReactNode;
}) {
  const stream = useNotificationStream(tenantSlug || null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const baseTitle = document.title.replace(/^\(\d+\+?\)\s/, "");
    document.title = stream.count > 0 ? `(${stream.count > 99 ? "99+" : stream.count}) ${baseTitle}` : baseTitle;
  }, [stream.count]);

  return (
    <NotificationStreamContext.Provider value={stream}>{children}</NotificationStreamContext.Provider>
  );
}

export function useNotificationStreamContext() {
  return useContext(NotificationStreamContext);
}
