import Link from "next/link";
import {
  BarChart3,
  CircleDollarSign,
  Clock,
  Package,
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
import HeroStatCard from "@/components/dashboard/HeroStatCard";
import AreaTrend from "@/components/charts/AreaTrend";
import RecentOrders from "@/components/dashboard/RecentOrders";
import TopProducts from "@/components/dashboard/TopProducts";
import LowStock from "@/components/dashboard/LowStock";
import StorePickerGrid from "@/components/dashboard/StorePickerGrid";
import { getDashboardSummary } from "@/lib/actions/dashboard";
import { parseRangeParams, type DashboardPeriod } from "@/lib/analytics/range";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/currency";
import { getCurrentSession, getSessionStoreConfig } from "@/lib/session-server";
import { listTenants } from "@/lib/platform/tenants";

function TrendHint({ percent, up }: { percent: number; up: boolean }) {
  return (
    <p className={`flex flex-wrap items-center gap-1 ${up ? "text-success" : "text-destructive"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      <span>
        {up ? "+" : ""}
        {percent.toFixed(1)}%
      </span>
      <span className="hidden text-muted-foreground sm:inline">vs previous period</span>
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
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          Stores ({stores.length})
        </h2>
        <StorePickerGrid stores={stores} />
      </div>
    </DashboardPageFrame>
  );
}

const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  "7": "Last 7 days",
  "30": "Last 30 days",
  "90": "Last 90 days",
  "365": "Last 12 months",
  custom: "Custom range",
};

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
  const { period, range } = parseRangeParams(params);
  const [summary, { region }] = await Promise.all([
    getDashboardSummary(period),
    getSessionStoreConfig(),
  ]);
  const formatCad = (n: number) => formatMoney(n, region, { fractionDigits: 0 });
  const { kpis } = summary;
  const revUp = kpis.revenueChangePercent >= 0;
  const ordUp = kpis.ordersChangePercent >= 0;

  const trendData = summary.revenueSeries.map((p) => ({
    date: p.date,
    label: p.label,
    value: p.revenue,
    secondaryValue: p.orders,
  }));

  return (
    <DashboardPageFrame
      title="Dashboard"
      description={`Store performance · ${PERIOD_LABEL[period]}.`}
      contentClassName="space-y-4 p-4 sm:space-y-6 sm:p-5"
      action={
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <PeriodToggle value={period} />
          <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
            <Link href="/analytics">
              <BarChart3 className="mr-2 h-4 w-4" />
              Analytics
            </Link>
          </Button>
          <Button asChild size="sm" className="w-full bg-primary text-primary-foreground sm:w-auto">
            <Link href="/products/new">
              <Plus className="mr-2 h-4 w-4" />
              Create product
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:items-stretch xl:gap-6">
        <div className="space-y-4 xl:col-span-2 xl:space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4">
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
              hint={<span className="text-muted-foreground">Avg. order value</span>}
            />
            <KpiCard
              title="Units sold"
              value={kpis.units.toLocaleString()}
              icon={<Package className="h-4 w-4" />}
              hint={<span className="text-muted-foreground">This period</span>}
            />
            <KpiCard
              title="New customers"
              value={kpis.newCustomers}
              icon={<UserRound className="h-4 w-4" />}
              hint={<span className="text-muted-foreground">{kpis.totalCustomers} all-time</span>}
            />
            <KpiCard
              title="Pending wholesale"
              value={kpis.wholesalePending}
              icon={
                <Clock className={kpis.wholesalePending > 0 ? "h-4 w-4 text-warning" : "h-4 w-4"} />
              }
              href={kpis.wholesalePending > 0 ? "/wholesale" : undefined}
              hint={
                <span className="text-muted-foreground">
                  {kpis.wholesalePending > 0 ? "View requests" : "No pending requests"}
                </span>
              }
              className={kpis.wholesalePending > 0 ? "border-warning/30 bg-warning/5" : undefined}
              valueClassName={kpis.wholesalePending > 0 ? "text-warning" : undefined}
              iconClassName={kpis.wholesalePending > 0 ? "border-warning/30 bg-warning/10 text-warning" : undefined}
            />
          </div>

          <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
            <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
              <CardTitle className="text-base font-semibold text-foreground">Revenue over time</CardTitle>
              <p className="text-sm text-muted-foreground">Paid orders · {PERIOD_LABEL[period]}</p>
            </CardHeader>
            <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
              <AreaTrend
                data={trendData}
                valueLabel="Revenue"
                secondaryLabel="Orders"
                format="money"
                emptyMessage="No paid orders in this period yet."
              />
            </CardContent>
          </Card>

          <TopProducts products={summary.topProducts} />
        </div>

        <div className="xl:col-span-1">
          <HeroStatCard
            periodLabel={PERIOD_LABEL[period]}
            totalOrders={kpis.orders}
            statusBreakdown={summary.orderStatusBreakdown}
            topProducts={summary.topProducts}
            formatMoney={formatCad}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <RecentOrders orders={summary.recentOrders} />
        <LowStock products={summary.lowStockProducts} />
      </div>
    </DashboardPageFrame>
  );
}
