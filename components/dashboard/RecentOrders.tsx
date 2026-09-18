"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RecentOrderItem } from "@/lib/analytics/types";
import DashboardEmpty from "./DashboardEmpty";
import { useMoney } from "@/components/providers/StoreConfigProvider";

interface RecentOrdersProps {
  orders: RecentOrderItem[];
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  Delivered: "bg-success/10 text-success",
  Shipped: "bg-chart-7/10 text-chart-7",
  Processing: "bg-info/10 text-info",
  Pending: "bg-warning/10 text-warning",
  Cancelled: "bg-destructive/10 text-destructive",
  Returned: "bg-chart-2/10 text-chart-2",
};

export default function RecentOrders({ orders }: RecentOrdersProps) {
  const { money: formatCad, date } = useMoney();
  const formatDate = (d: Date) => date(d, { dateStyle: "short" });

  return (
    <Card className="flex h-full flex-col rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
      <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <div>
          <CardTitle className="text-base font-semibold text-foreground">Recent orders</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">Latest activity · all time</p>
        </div>
        <Link href="/orders" className="text-sm font-medium text-primary hover:underline">
          View all
        </Link>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto p-4 pt-3 sm:p-5 sm:pt-3">
        {orders.length === 0 ? (
          <DashboardEmpty
            message="No orders yet."
            action={
              <Link href="/orders" className="text-sm font-medium text-primary hover:underline">
                Go to orders
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {orders.map((order) => (
              <Link
                key={order._id}
                href={`/orders/${order._id}`}
                className="flex min-w-0 flex-col gap-2 rounded-xl border border-border p-3 transition-colors hover:bg-accent sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium text-foreground">#{order.shortId}</span>
                  <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {formatCad(order.totalAmount)}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-xs capitalize ${STATUS_BADGE_CLASS[order.status] ?? ""}`}
                  >
                    {order.status}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
