"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RecentOrderItem } from "@/lib/actions/dashboard";
import DashboardEmpty from "./DashboardEmpty";
import { useMoney } from "@/components/providers/StoreConfigProvider";

interface RecentOrdersProps {
  orders: RecentOrderItem[];
}

export default function RecentOrders({ orders }: RecentOrdersProps) {
  const { money: formatCad, date } = useMoney();
  const formatDate = (d: Date) => date(d, { dateStyle: "short" });

  return (
    <Card className="rounded-xl border-slate-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <div>
          <CardTitle className="text-base font-semibold text-slate-900">Recent orders</CardTitle>
          <p className="mt-0.5 text-xs text-slate-500">Latest activity · all time</p>
        </div>
        <Link href="/orders" className="text-sm font-medium text-green-700 hover:underline">
          View all
        </Link>
      </CardHeader>
      <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
        {orders.length === 0 ? (
          <DashboardEmpty
            message="No orders yet."
            action={
              <Link href="/orders" className="text-sm font-medium text-green-700 hover:underline">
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
                className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 p-3 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">#{order.shortId}</span>
                  <p className="text-xs text-slate-500">{formatDate(order.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-900">
                    {formatCad(order.totalAmount)}
                  </span>
                  <Badge variant="secondary" className="text-xs capitalize">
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
