import Link from "next/link";
import {
  CircleDollarSign,
  Clock,
  Plus,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  UserRound,
} from "lucide-react";

import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import PeriodToggle from "@/components/dashboard/PeriodToggle";
import KpiCard from "@/components/dashboard/KpiCard";
import RevenueChart from "@/components/dashboard/RevenueChart";
import RecentOrders from "@/components/dashboard/RecentOrders";
import OrderStatusBreakdown from "@/components/dashboard/OrderStatusBreakdown";
import TopProducts from "@/components/dashboard/TopProducts";
import LowStock from "@/components/dashboard/LowStock";
import StorePickerGrid from "@/components/dashboard/StorePickerGrid";
import {
  getDashboardSummary,
  type DashboardPeriod,
} from "@/lib/actions/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/currency";
import { getCurrentSession, getSessionStoreConfig } from "@/lib/session-server";
import { listTenants } from "@/lib/platform/tenants";

const parsePeriod = (value: string | string[] | undefined): DashboardPeriod => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "7" || raw === "90" || raw === "30") return raw;
  return "30";
};

function TrendHint({ percent, up }: { percent: number; up: boolean }) {
  return (
    <p className={`flex flex-wrap items-center gap-1 ${up ? "text-green-600" : "text-red-600"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      <span>
        {up ? "+" : ""}
        {percent.toFixed(1)}%
      </span>
      <span className="hidden text-slate-500 sm:inline">vs previous period</span>
    </p>
  );
}

async function SuperadminHome({ username }: { username: string }) {
  const stores = await listTenants();

  return (
    <DashboardPageFrame
      title={`Welcome, ${username}`}
      description="You're signed in with platform-wide access. Pick a store to view its dashboard, or manage admin accounts."
      contentClassName="space-y-6 p-4 sm:p-5"
      action={
        <Button asChild className="w-full bg-violet-600 text-white hover:bg-violet-700 sm:w-auto">
          <Link href="/super-admin">
            <ShieldCheck className="mr-2 h-4 w-4" />
            Open Super Admin
          </Link>
        </Button>
      }
    >
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-700">
          Stores ({stores.length})
        </h2>
        <StorePickerGrid stores={stores} />
      </div>
    </DashboardPageFrame>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const session = await getCurrentSession();
  if (session?.isSuperadmin && !session.tenant) {
    return <SuperadminHome username={session.username} />;
  }

  const params = await searchParams;
  const period = parsePeriod(params.period);
  const [summary, { region }] = await Promise.all([
    getDashboardSummary(period),
    getSessionStoreConfig(),
  ]);
  const formatCad = (n: number) => formatMoney(n, region, { fractionDigits: 0 });
  const { kpis } = summary;
  const revUp = kpis.revenueChangePercent >= 0;
  const ordUp = kpis.ordersChangePercent >= 0;

  return (
    <DashboardPageFrame
      title="Dashboard"
      description={`Store performance over the last ${period} days.`}
      contentClassName="space-y-6 p-4 sm:p-5"
      action={
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <PeriodToggle value={period} />
          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
            <Link href="/orders">
              <ShoppingBag className="mr-2 h-4 w-4" />
              View orders
            </Link>
          </Button>
          <Button asChild size="sm" className="w-full bg-slate-900 text-white sm:w-auto">
            <Link href="/products/new">
              <Plus className="mr-2 h-4 w-4" />
              Create product
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5">
        <KpiCard
          title="Revenue"
          value={formatCad(kpis.revenue)}
          icon={<CircleDollarSign className="h-4 w-4" />}
          hint={<TrendHint percent={kpis.revenueChangePercent} up={revUp} />}
        />
        <KpiCard
          title="Orders"
          value={kpis.orders}
          icon={<ShoppingBag className="h-4 w-4" />}
          hint={<TrendHint percent={kpis.ordersChangePercent} up={ordUp} />}
        />
        <KpiCard
          title="AOV"
          value={formatCad(kpis.aov)}
          icon={<Receipt className="h-4 w-4" />}
          hint="Avg. order value"
        />
        <KpiCard
          title="Customers"
          value={kpis.totalCustomers}
          icon={<UserRound className="h-4 w-4" />}
          hint="All time"
        />
        <KpiCard
          title="Pending wholesale"
          value={kpis.wholesalePending}
          icon={
            <Clock className={kpis.wholesalePending > 0 ? "h-4 w-4 text-amber-600" : "h-4 w-4"} />
          }
          href={kpis.wholesalePending > 0 ? "/wholesale" : undefined}
          hint={kpis.wholesalePending > 0 ? "View requests" : "No pending requests"}
          className={kpis.wholesalePending > 0 ? "border-amber-300 bg-amber-50/70" : undefined}
          valueClassName={kpis.wholesalePending > 0 ? "text-amber-700" : undefined}
        />
      </div>

      <Card className="rounded-xl border-slate-200 shadow-sm">
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
          <CardTitle className="text-base font-semibold text-slate-900">Revenue over time</CardTitle>
          <p className="text-sm text-slate-500">Paid orders · Last {period} days</p>
        </CardHeader>
        <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
          <RevenueChart data={summary.revenueTimeSeries} period={period} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <RecentOrders orders={summary.recentOrders} />
        <OrderStatusBreakdown breakdown={summary.orderStatusBreakdown} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <TopProducts products={summary.topProducts} />
        <LowStock products={summary.lowStockProducts} />
      </div>
    </DashboardPageFrame>
  );
}
