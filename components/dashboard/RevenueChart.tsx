"use client";

import { useEffect, useState } from "react";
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
import DashboardEmpty from "./DashboardEmpty";
import { useMoney } from "@/components/providers/StoreConfigProvider";

const STROKE = "#059669";
const FILL = "#10b981";

interface RevenueChartProps {
  data: RevenueTimeSeriesPoint[];
  period: "7" | "30" | "90";
}

export default function RevenueChart({ data }: RevenueChartProps) {
  const { money: formatCad, date, symbol } = useMoney();
  const formatDateShort = (dateStr: string) =>
    date(dateStr + "T12:00:00", { month: "short", day: "numeric" });
  const [height, setHeight] = useState(220);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setHeight(media.matches ? 300 : 220);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const chartData = data.map((d) => ({
    ...d,
    displayDate: formatDateShort(d.date),
  }));

  const hasRevenue = data.some((d) => d.revenue > 0);

  if (!hasRevenue) {
    return <DashboardEmpty message="No paid orders in this period yet." />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={FILL} stopOpacity={0.28} />
            <stop offset="95%" stopColor={FILL} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis
          dataKey="displayDate"
          tick={{ fontSize: 11, fill: "#64748b" }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tickFormatter={(v) =>
            v >= 1000 ? `${symbol}${(v / 1000).toFixed(0)}k` : `${symbol}${v}`
          }
          tick={{ fontSize: 11, fill: "#64748b" }}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload;
            return (
              <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                <p className="text-sm font-medium text-slate-900">{p.displayDate}</p>
                <p className="text-sm text-slate-600">Revenue: {formatCad(p.revenue)}</p>
                <p className="text-xs text-slate-500">Orders: {p.orders}</p>
              </div>
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke={STROKE}
          strokeWidth={2}
          fill="url(#revenueGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
