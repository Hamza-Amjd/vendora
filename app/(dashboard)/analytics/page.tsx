import Link from "next/link";
import {
  AlertTriangle,
  CircleDollarSign,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
  UserPlus,
  Users,
} from "lucide-react";

import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import PeriodToggle from "@/components/dashboard/PeriodToggle";
import KpiCard from "@/components/dashboard/KpiCard";
import AreaTrend from "@/components/charts/AreaTrend";
import BarList from "@/components/charts/BarList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSessionModels } from "@/lib/session-server";
import { getSessionStoreConfig } from "@/lib/session-server";
import { formatMoney } from "@/lib/currency";
import { parseRangeParams, type DashboardPeriod } from "@/lib/analytics/range";
import {
  getCategoryPerformance,
  getChannelSplit,
  getInventorySummary,
  getKpiSummary,
  getLowStockProducts,
  getNewVsReturning,
  getPaymentMethodSplit,
  getRevenueSeries,
  getTopCustomers,
} from "@/lib/analytics/queries";

const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  "7": "Last 7 days",
  "30": "Last 30 days",
  "90": "Last 90 days",
  "365": "Last 12 months",
  custom: "Custom range",
};

const CHANNEL_LABEL: Record<string, string> = {
  web: "Web",
  manual: "Manual",
  mobile: "Mobile",
  wholesale: "Wholesale",
};

export default async function AnalyticsOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const params = await searchParams;
  const { period, range } = parseRangeParams(params);

  const [scope, { region }] = await Promise.all([requireSessionModels(), getSessionStoreConfig()]);
  const { models } = scope;
  const formatCad = (n: number) => formatMoney(n, region, { fractionDigits: 0 });

  const [kpis, revenueSeries, channelSplit, paymentSplit, categories, topCustomers, inventory, lowStock, newVsReturning] =
    await Promise.all([
      getKpiSummary(models, range),
      getRevenueSeries(models, range),
      getChannelSplit(models, range),
      getPaymentMethodSplit(models, range),
      getCategoryPerformance(models, range),
      getTopCustomers(models, 8),
      getInventorySummary(models),
      getLowStockProducts(models, 6),
      getNewVsReturning(models, range),
    ]);

  const trendData = revenueSeries.map((p) => ({
    date: p.date,
    label: p.label,
    value: p.revenue,
    secondaryValue: p.orders,
  }));

  return (
    <DashboardPageFrame
      title="Analytics"
      description={`Sales, catalog and customer performance · ${PERIOD_LABEL[period]}.`}
      contentClassName="space-y-6 p-4 sm:p-5"
      action={<PeriodToggle value={period} />}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
        <KpiCard
          title="Net revenue"
          value={formatCad(kpis.netRevenue)}
          icon={<CircleDollarSign className="h-4 w-4" />}
          hint={<span className="text-muted-foreground">{formatCad(kpis.revenue)} gross</span>}
        />
        <KpiCard
          title="Orders"
          value={kpis.orders}
          icon={<ShoppingBag className="h-4 w-4" />}
          hint={<span className="text-muted-foreground">{kpis.units.toLocaleString()} units</span>}
        />
        <KpiCard
          title="AOV"
          value={formatCad(kpis.aov)}
          icon={<Receipt className="h-4 w-4" />}
        />
        <KpiCard
          title="Refund rate"
          value={`${kpis.refundRate.toFixed(1)}%`}
          icon={<RotateCcw className="h-4 w-4" />}
          hint={<span className="text-muted-foreground">{formatCad(kpis.refundTotal)} refunded</span>}
        />
        <KpiCard
          title="New customers"
          value={newVsReturning.newCustomers}
          icon={<UserPlus className="h-4 w-4" />}
        />
        <KpiCard
          title="Returning"
          value={newVsReturning.returningCustomers}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          title="Stock value"
          value={formatCad(inventory.totalStockValue)}
          icon={<Package className="h-4 w-4" />}
          hint={<span className="text-muted-foreground">{inventory.totalStockUnits.toLocaleString()} units</span>}
        />
        <KpiCard
          title="Low / out of stock"
          value={inventory.lowStockCount + inventory.outOfStockCount}
          icon={<AlertTriangle className={inventory.outOfStockCount > 0 ? "h-4 w-4 text-destructive" : "h-4 w-4"} />}
          href="/products"
          className={inventory.outOfStockCount > 0 ? "border-destructive/30 bg-destructive/5" : undefined}
          valueClassName={inventory.outOfStockCount > 0 ? "text-destructive" : undefined}
        />
      </div>

      <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
        <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
          <CardTitle className="text-base font-semibold text-foreground">Net revenue over time</CardTitle>
          <p className="text-sm text-muted-foreground">{PERIOD_LABEL[period]}</p>
        </CardHeader>
        <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
          <AreaTrend
            data={trendData}
            valueLabel="Revenue"
            secondaryLabel="Orders"
            format="money"
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Sales by channel</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
            <BarList
              items={channelSplit.map((c, i) => ({
                label: CHANNEL_LABEL[c.channel] ?? c.channel,
                value: c.revenue,
                color: `var(--chart-${(i % 8) + 1})`,
              }))}
              format="money"
            />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Payment methods</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
            <BarList
              items={paymentSplit.map((p, i) => ({
                label: p.method,
                value: p.revenue,
                color: `var(--chart-${((i + 2) % 8) + 1})`,
              }))}
              format="money"
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
        <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Category performance</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
            {categories.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No sales in this period.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.slice(0, 8).map((c) => (
                    <TableRow key={`${c.category}-${c.subcategory ?? ""}`}>
                      <TableCell className="font-medium text-foreground">
                        {c.category}
                        {c.subcategory ? (
                          <span className="ml-1 text-xs text-muted-foreground">/ {c.subcategory}</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.quantitySold}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCad(c.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Top customers</CardTitle>
            <Link href="/customers" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
            {topCustomers.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No customers yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Lifetime spend</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topCustomers.map((c) => (
                    <TableRow key={c._id}>
                      <TableCell>
                        <Link href={`/customers/${c._id}`} className="font-medium text-foreground hover:underline">
                          {c.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{c.email}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.totalOrders}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCad(c.totalSpent)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {lowStock.length > 0 ? (
        <Card className="rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Needs restocking</CardTitle>
            <Link href="/products" className="text-sm font-medium text-primary hover:underline">
              View products
            </Link>
          </CardHeader>
          <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {lowStock.map((p) => (
                <Link
                  key={p._id}
                  href={`/products/${p._id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-accent"
                >
                  <span className="truncate text-sm font-medium text-foreground">{p.title}</span>
                  <span className={`shrink-0 text-sm font-medium ${p.stock === 0 ? "text-destructive" : "text-warning"}`}>
                    {p.stock} left
                  </span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </DashboardPageFrame>
  );
}
