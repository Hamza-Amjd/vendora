"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrderStatusBreakdown as OrderStatusBreakdownType } from "@/lib/actions/dashboard";

const STATUS_COLORS: Record<string, string> = {
  Pending: "bg-yellow-500",
  Processing: "bg-blue-500",
  Shipped: "bg-purple-500",
  Delivered: "bg-green-500",
  Cancelled: "bg-red-500",
  Returned: "bg-orange-500",
};

interface OrderStatusBreakdownProps {
  breakdown: OrderStatusBreakdownType[];
}

export default function OrderStatusBreakdown({ breakdown }: OrderStatusBreakdownProps) {
  const total = breakdown.reduce((s, x) => s + x.count, 0);
  const maxCount = Math.max(...breakdown.map((x) => x.count), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order status</CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <div className="space-y-3">
            {breakdown.map(({ status, count }) => (
              <div key={status} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{status}</span>
                  <span className="font-medium">{count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${STATUS_COLORS[status] || "bg-gray-500"}`}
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
