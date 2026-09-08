"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { RevenueTimeSeriesPoint } from "@/lib/actions/dashboard";

const formatCad = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const formatDateShort = (dateStr: string) =>
  new Date(dateStr + "T12:00:00").toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
  });

interface RevenueChartProps {
  data: RevenueTimeSeriesPoint[];
  period: "7" | "30" | "90";
}

export default function RevenueChart({ data, period }: RevenueChartProps) {
  const chartData = data.map((d) => ({
    ...d,
    displayDate: formatDateShort(d.date),
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart
        data={chartData}
        margin={{ top: 10, right: 20, bottom: 10, left: 10 }}
      >
        <defs>
          <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis
          dataKey="displayDate"
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload;
            return (
              <div className="rounded-lg border bg-background p-3 shadow-sm">
                <p className="text-sm font-medium">{p.displayDate}</p>
                <p className="text-sm text-muted-foreground">
                  Revenue: {formatCad(p.revenue)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Orders: {p.orders}
                </p>
              </div>
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          fill="url(#revenueGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
