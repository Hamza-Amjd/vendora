import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getDashboardSummary,
  type DashboardPeriod,
} from "@/lib/actions/dashboard";
import Link from "next/link";
import {
  CircleDollarSign,
  ShoppingBag,
  UserRound,
  Clock,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import RevenueChart from "@/components/dashboard/RevenueChart";
import RecentOrders from "@/components/dashboard/RecentOrders";
import OrderStatusBreakdown from "@/components/dashboard/OrderStatusBreakdown";
import TopProducts from "@/components/dashboard/TopProducts";
import LowStock from "@/components/dashboard/LowStock";

const formatCad = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

export default async function Home() {
  const period: DashboardPeriod = "30";
  const summary = await getDashboardSummary(period);

  const { kpis } = summary;
  const revUp = kpis.revenueChangePercent >= 0;
  const ordUp = kpis.ordersChangePercent >= 0;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Store performance over the last {period} days.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <CircleDollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCad(kpis.revenue)}</div>
            <p
              className={`flex items-center gap-1 text-xs ${revUp ? "text-green-600" : "text-red-600"}`}
            >
              {revUp ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {revUp ? "+" : ""}
              {kpis.revenueChangePercent.toFixed(1)}% vs previous period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Orders</CardTitle>
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.orders}</div>
            <p
              className={`flex items-center gap-1 text-xs ${ordUp ? "text-green-600" : "text-red-600"}`}
            >
              {ordUp ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {ordUp ? "+" : ""}
              {kpis.ordersChangePercent.toFixed(1)}% vs previous period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">AOV</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCad(kpis.aov)}</div>
            <p className="text-xs text-muted-foreground">Avg. order value</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customers</CardTitle>
            <UserRound className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.totalCustomers}</div>
          </CardContent>
        </Card>

        <Card
          className={
            kpis.wholesalePending > 0
              ? "border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20"
              : ""
          }
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending wholesale</CardTitle>
            <Clock
              className={
                kpis.wholesalePending > 0
                  ? "h-4 w-4 text-amber-600"
                  : "h-4 w-4 text-muted-foreground"
              }
            />
          </CardHeader>
          <CardContent>
            <div
              className={
                kpis.wholesalePending > 0 ? "text-2xl font-bold text-amber-700 dark:text-amber-500" : "text-2xl font-bold"
              }
            >
              {kpis.wholesalePending}
            </div>
            {kpis.wholesalePending > 0 && (
              <Link
                href="/wholesale"
                className="text-xs font-medium text-primary hover:underline"
              >
                View requests
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue over time</CardTitle>
          <p className="text-sm text-muted-foreground">
            Paid orders · Last {period} days
          </p>
        </CardHeader>
        <CardContent className="pl-2">
          <RevenueChart data={summary.revenueTimeSeries} period={period} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentOrders orders={summary.recentOrders} />
        <OrderStatusBreakdown breakdown={summary.orderStatusBreakdown} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopProducts products={summary.topProducts} />
        <LowStock products={summary.lowStockProducts} />
      </div>
    </div>
  );
}
