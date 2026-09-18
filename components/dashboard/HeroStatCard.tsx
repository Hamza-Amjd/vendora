import Link from "next/link";

import DonutRing, { type DonutSegment } from "@/components/charts/DonutRing";
import type { OrderStatusBreakdown } from "@/lib/analytics/types";

const STATUS_COLOR: Record<string, string> = {
  Delivered: "var(--chart-3)",
  Processing: "var(--chart-1)",
  Pending: "var(--chart-4)",
  Shipped: "var(--chart-7)",
  Returned: "var(--chart-2)",
  Cancelled: "var(--chart-8)",
};

interface HeroStatCardProps {
  periodLabel: string;
  totalOrders: number;
  statusBreakdown: OrderStatusBreakdown[];
}

/** Order-status ring with a fulfillment breakdown list. */
export default function HeroStatCard({
  periodLabel,
  totalOrders,
  statusBreakdown,
}: HeroStatCardProps) {
  const segments: DonutSegment[] = statusBreakdown
    .filter((s) => s.count > 0)
    .map((s) => ({ name: s.status, value: s.count, color: STATUS_COLOR[s.status] ?? "var(--chart-6)" }));

  const total = statusBreakdown.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-hero-border bg-hero p-5 text-hero-foreground shadow-lg shadow-foreground/10">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full opacity-[0.08] blur-3xl dark:opacity-20"
        style={{ backgroundColor: "hsl(var(--hero-glow))" }}
      />

      <div className="relative flex items-center justify-between">
        <h3 className="text-base font-semibold">Order status</h3>
        <span className="rounded-full border border-hero-border bg-hero-muted/60 px-2.5 py-1 text-[11px] font-medium text-hero-foreground/70">
          {periodLabel}
        </span>
      </div>

      <div className="relative flex flex-col items-center gap-3 py-4">
        <DonutRing
          data={segments}
          centerLabel="orders"
          centerValue={totalOrders.toLocaleString()}
          size={160}
        />
      </div>

      <div className="relative space-y-1 border-t border-hero-border pt-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-medium text-hero-foreground/80">Fulfillment</h4>
          <Link href="/orders" className="text-xs font-medium text-hero-foreground/60 hover:text-hero-foreground">
            View orders
          </Link>
        </div>
        {total === 0 ? (
          <p className="py-2 text-xs text-hero-foreground/50">No orders placed yet in this period.</p>
        ) : (
          statusBreakdown
            .filter((s) => s.count > 0)
            .map((s) => {
            const pct = total > 0 ? Math.round((s.count / total) * 100) : 0;
            return (
              <div
                key={s.status}
                className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-sm"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-hero-foreground/80">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: STATUS_COLOR[s.status] ?? "var(--chart-6)" }}
                  />
                  {s.status}
                </span>
                <span className="shrink-0 tabular-nums text-hero-foreground/50">
                  {s.count}
                  <span className="ml-2 text-hero-foreground/35">{pct}%</span>
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
