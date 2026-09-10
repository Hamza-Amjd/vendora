"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrderStatusBreakdown as OrderStatusBreakdownType } from "@/lib/actions/dashboard";
import DashboardEmpty from "./DashboardEmpty";

const STATUS_COLORS: Record<string, string> = {
  Pending: "bg-amber-500",
  Processing: "bg-blue-500",
  Shipped: "bg-violet-500",
  Delivered: "bg-emerald-500",
  Cancelled: "bg-red-500",
  Returned: "bg-orange-500",
};

interface OrderStatusBreakdownProps {
  breakdown: OrderStatusBreakdownType[];
}

export default function OrderStatusBreakdown({ breakdown }: OrderStatusBreakdownProps) {
  const visible = breakdown.filter((x) => x.count > 0);
  const total = visible.reduce((s, x) => s + x.count, 0);
  const maxCount = Math.max(...visible.map((x) => x.count), 1);

  return (
    <Card className="rounded-xl border-slate-200 shadow-sm">
      <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">Order status</CardTitle>
        <p className="text-xs text-slate-500">All time</p>
      </CardHeader>
      <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
        {total === 0 ? (
          <DashboardEmpty message="No orders yet." />
        ) : (
          <div className="space-y-3">
            {visible.map(({ status, count }) => (
              <div key={status} className="space-y-1">
                <div className="flex justify-between text-sm text-slate-700">
                  <span>{status}</span>
                  <span className="font-medium text-slate-900">{count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${STATUS_COLORS[status] || "bg-slate-400"}`}
                    style={{ width: `${(count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
