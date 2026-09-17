"use client";

import { useMoney } from "@/components/providers/StoreConfigProvider";
import { cn } from "@/lib/utils";

export type BarListItem = {
  label: string;
  value: number;
  color?: string;
};

interface BarListProps {
  items: BarListItem[];
  /** How to format each value. See AreaTrend's `format` prop for why this is
   * a string rather than a function - a server component can't pass a
   * function to a client component. Defaults to a plain integer. */
  format?: "money" | "number";
  /** Escape hatch for a client-side caller; overrides `format`. */
  formatValue?: (n: number) => string;
  emptyMessage?: string;
  className?: string;
}

/** A horizontal bar-list (magnitude by category) - thin rounded bars, a
 * value label on every row instead of an axis, sized relative to the
 * largest item. Used for channel/payment/category breakdowns where a full
 * chart would be overkill for 3-6 rows. */
export default function BarList({
  items,
  format = "number",
  formatValue,
  emptyMessage = "No data in this period yet.",
  className,
}: BarListProps) {
  const { money } = useMoney();
  const fmt = formatValue ?? (format === "money" ? money : (n: number) => n.toLocaleString());
  const max = Math.max(...items.map((i) => i.value), 1);

  if (items.length === 0 || items.every((i) => i.value === 0)) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="min-w-0 truncate font-medium text-foreground">{item.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{fmt(item.value)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max((item.value / max) * 100, item.value > 0 ? 2 : 0)}%`,
                backgroundColor: item.color ?? "var(--chart-1)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
