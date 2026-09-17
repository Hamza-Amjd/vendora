"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { List, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { cn } from "@/lib/utils";

export type AreaTrendPoint = {
  date: string;
  label: string;
  value: number;
  secondaryValue?: number;
};

interface AreaTrendProps {
  data: AreaTrendPoint[];
  valueLabel: string;
  secondaryLabel?: string;
  /**
   * How to format `value`. A server component can only pass this as a
   * string - a function crossing the server/client boundary is a runtime
   * error in Next's RSC model, so "money" is resolved to the store's
   * currency formatter (useMoney()) inside this client component instead of
   * being passed in from the caller. "number" formats as a plain integer.
   */
  format?: "money" | "number";
  /** Escape hatch for a client-side caller that wants a custom formatter -
   * safe because it never crosses the server/client boundary. Overrides `format`. */
  formatValue?: (n: number) => string;
  emptyMessage?: string;
  className?: string;
  height?: number;
}

/**
 * A validated single-series (or one primary + one secondary count) trend
 * chart. Deliberately one y-axis - a second metric of a different scale
 * (orders vs revenue) belongs in its own chart or its own indexed line, per
 * the dataviz skill's "never dual-axis" rule; here the secondary value only
 * appears in the tooltip and the table view, never as a second scale.
 */
export default function AreaTrend({
  data,
  valueLabel,
  secondaryLabel,
  format = "money",
  formatValue,
  emptyMessage = "No data in this period yet.",
  className,
  height = 280,
}: AreaTrendProps) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const { money } = useMoney();
  const fmt = formatValue ?? (format === "number" ? (n: number) => n.toLocaleString() : money);
  const hasData = data.some((d) => d.value > 0);

  if (!hasData) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex justify-end">
        <div className="inline-flex items-center rounded-lg border border-border p-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setView("chart")}
            className={cn("h-7 gap-1.5 px-2.5 text-xs", view === "chart" && "bg-accent text-accent-foreground")}
            aria-pressed={view === "chart"}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Chart
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setView("table")}
            className={cn("h-7 gap-1.5 px-2.5 text-xs", view === "table" && "bg-accent text-accent-foreground")}
            aria-pressed={view === "table"}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </Button>
        </div>
      </div>

      {view === "chart" ? (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="areaTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-3)" stopOpacity={0.32} />
                <stop offset="95%" stopColor="var(--chart-3)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={(v) => fmt(v)}
              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as AreaTrendPoint;
                return (
                  <div className="rounded-lg border border-border/50 bg-popover p-3 shadow-xl">
                    <p className="text-sm font-medium text-popover-foreground">{p.label}</p>
                    <p className="text-sm text-muted-foreground">
                      {valueLabel}: {fmt(p.value)}
                    </p>
                    {secondaryLabel && typeof p.secondaryValue === "number" ? (
                      <p className="text-xs text-muted-foreground">
                        {secondaryLabel}: {p.secondaryValue}
                      </p>
                    ) : null}
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke="var(--chart-3)"
              strokeWidth={2}
              fill="url(#areaTrendFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="max-h-72 overflow-auto rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">{valueLabel}</TableHead>
                {secondaryLabel ? <TableHead className="text-right">{secondaryLabel}</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow key={d.date}>
                  <TableCell>{d.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(d.value)}</TableCell>
                  {secondaryLabel ? (
                    <TableCell className="text-right tabular-nums">{d.secondaryValue ?? 0}</TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
