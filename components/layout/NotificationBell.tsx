"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Package, ClipboardList, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotificationStreamContext } from "@/components/providers/NotificationStreamProvider";
import { usePushSubscription } from "@/lib/hooks/usePushSubscription";
import { groupNotificationsByDay, type NotificationItem } from "@/lib/notification-grouping";

const TYPE_ICON: Record<NotificationItem["type"], typeof Package> = {
  "order.created": Package,
  "wholesale.created": ClipboardList,
  "wholesale.status_changed": RefreshCw,
};

type Filter = "all" | "unread";

export default function NotificationBell() {
  const { count, lastEvent, refresh } = useNotificationStreamContext();
  const push = usePushSubscription();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=20");
      if (!res.ok) throw new Error("Failed to load notifications");
      const data = await res.json();
      setItems(data.notifications ?? []);
    } catch {
      toast.error("Could not load notifications");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) loadNotifications();
  };

  // A live Pusher event arrives while the panel may or may not be open -
  // prepend it to the already-fetched list so it shows up without a refetch.
  useEffect(() => {
    if (!lastEvent) return;
    setItems((prev) => (prev.some((item) => item.id === lastEvent.id) ? prev : [lastEvent, ...prev]));
  }, [lastEvent]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    refresh();
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {
      toast.error("Could not mark as read");
    }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    refresh();
    try {
      const res = await fetch("/api/notifications/mark-all-read", { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {
      toast.error("Could not mark all as read");
    }
  };

  const visibleItems = filter === "unread" ? items.filter((item) => !item.read) : items;
  const groups = groupNotificationsByDay(visibleItems);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count > 0 ? `Notifications (${count} unread)` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold text-foreground">Notifications</span>
          {items.some((item) => !item.read) && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-medium text-primary hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 border-b border-border px-3 py-2">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={clsx(
                "rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                filter === value
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/50"
              )}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="max-h-[65vh] overflow-y-auto">
          {loading ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading...</p>
          ) : groups.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {filter === "unread" ? "No unread notifications" : "You're all caught up"}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
                  {group.label}
                </p>
                <ul className="divide-y divide-border">
                  {group.items.map((item) => {
                    const Icon = TYPE_ICON[item.type] ?? Bell;
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.link}
                          onClick={() => {
                            setOpen(false);
                            if (!item.read) markRead(item.id);
                          }}
                          className={clsx(
                            "block px-4 py-3 text-sm transition-colors hover:bg-accent",
                            !item.read && "bg-accent/40"
                          )}
                        >
                          <div className="flex items-start gap-2.5">
                            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-foreground">{item.title}</p>
                              <p className="line-clamp-2 text-muted-foreground">{item.message}</p>
                              <p className="mt-1 text-xs text-muted-foreground/70">
                                {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                              </p>
                            </div>
                            {!item.read && (
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            )}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        {push.supported && (
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
            <span className="text-xs text-muted-foreground">Device notifications</span>
            <button
              type="button"
              disabled={push.loading}
              onClick={() => (push.enabled ? push.disable() : push.enable())}
              className={clsx(
                "text-xs font-medium disabled:opacity-60",
                push.enabled ? "text-muted-foreground hover:text-destructive" : "text-primary hover:underline"
              )}
            >
              {push.enabled ? "Turn off" : "Enable"}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
