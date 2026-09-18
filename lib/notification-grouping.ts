export type NotificationItem = {
  id: string;
  type: "order.created" | "wholesale.created" | "wholesale.status_changed";
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read: boolean;
};

export type NotificationGroup = {
  label: "Today" | "Yesterday" | "Earlier";
  items: NotificationItem[];
};

/** Buckets notifications into Today/Yesterday/Earlier for the panel list,
 *  omitting empty buckets. Matches the day-grouping pattern used by most
 *  notification inboxes (GitHub, Linear) instead of one flat list. */
export function groupNotificationsByDay(items: NotificationItem[]): NotificationGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  const buckets: Record<NotificationGroup["label"], NotificationItem[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of items) {
    const created = new Date(item.createdAt);
    if (created >= startOfToday) buckets.Today.push(item);
    else if (created >= startOfYesterday) buckets.Yesterday.push(item);
    else buckets.Earlier.push(item);
  }

  return (["Today", "Yesterday", "Earlier"] as const)
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}
