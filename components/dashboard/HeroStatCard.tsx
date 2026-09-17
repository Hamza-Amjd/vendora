import Link from "next/link";

import DonutRing, { type DonutSegment } from "@/components/charts/DonutRing";
import type { OrderStatusBreakdown, TopProductItem } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

// Fixed status -> chart-slot mapping (identity, never rank) so a status
// always reads the same color regardless of which statuses are non-zero.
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
  topProducts: TopProductItem[];
  formatMoney: (n: number) => string;
}

/** The one dark "hero" module per screen: a status ring plus a ranked
 * product list, echoing the reference dashboard's "Total sale by unit" +
 * "Top stores" pairing. Reserved for this single card - every other
 * surface stays on the neutral --card token.
 *
 * The ring+legend section is a `flex-1` that centers its content, rather
 * than a fixed-height block above a `mt-auto`-pushed product list - on a
 * tall card (this one is height-matched to the KPI+chart column beside it)
 * a fixed layout leaves a large dead gap between the legend and "Top
 * products". Centering the middle section closes that gap regardless of
 * how tall the card ends up being.
 *
 * The card tracks the theme (white in light mode, dark in dark mode) via
 * the --hero token, same as every other card - only the brand-blue glow
 * accent and slightly stronger elevation make it "the" card on the screen. */
export default function HeroStatCard({
  periodLabel,
  totalOrders,
  statusBreakdown,
  topProducts,
  formatMoney,
}: HeroStatCardProps) {
  const segments: DonutSegment[] = statusBreakdown
    .filter((s) => s.count > 0)
    .map((s) => ({ name: s.status, value: s.count, color: STATUS_COLOR[s.status] ?? "var(--chart-6)" }));

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-hero-border bg-hero p-5 text-hero-foreground shadow-lg shadow-foreground/10">
      {/* A single soft brand-blue glow, reserved for this one hero surface -
          ties the card to the app's primary hue instead of reading as a
          generic black box. Fixed + pointer-events-none, never on a
          scrolling area, per the usual blur/glow performance guardrails. */}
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

      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 py-6">
        <DonutRing
          data={segments}
          centerLabel="orders"
          centerValue={totalOrders.toLocaleString()}
          size={200}
        />

        {segments.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5">
            {segments.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5 text-xs text-hero-foreground/70">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
                <span className="text-hero-foreground/40">{s.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-hero-foreground/50">
            No orders placed yet in this period.
          </p>
        )}
      </div>

      <div className="relative space-y-1 border-t border-hero-border pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-medium text-hero-foreground/80">Top products</h4>
          <Link href="/products" className="text-xs font-medium text-hero-foreground/60 hover:text-hero-foreground">
            View all
          </Link>
        </div>
        {topProducts.length === 0 ? (
          <p className="py-2 text-xs text-hero-foreground/50">No sales in this period.</p>
        ) : (
          topProducts.slice(0, 5).map((p, i) => (
            <div
              key={`${p.productId ?? p.title}-${i}`}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm",
                i === 0 && "bg-hero-muted"
              )}
            >
              <span className="min-w-0 truncate text-hero-foreground/90">{p.title}</span>
              <span className="shrink-0 tabular-nums text-hero-foreground/60">{formatMoney(p.revenue)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
