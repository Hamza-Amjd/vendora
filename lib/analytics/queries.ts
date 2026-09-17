import { eachDayOfInterval, format } from "date-fns";

import type { TenantModels } from "../tenant-db";
import {
  categoryPerformancePipeline,
  channelSplitPipeline,
  inventorySummaryPipeline,
  kpiFacetPipeline,
  newVsReturningPipeline,
  orderStatusBreakdownPipeline,
  paymentMethodPipeline,
  revenueSeriesPipeline,
  topProductsPipeline,
} from "./pipelines";
import {
  granularityFor,
  percentChange,
  previousRange,
  type DateRange,
  type DashboardPeriod,
} from "./range";
import type {
  CategoryPerformanceItem,
  ChannelSplitItem,
  DashboardSummary,
  InventorySummary,
  KpiSummary,
  LowStockProduct,
  OrderStatusBreakdown,
  PaymentMethodItem,
  RecentOrderItem,
  RevenueSeriesPoint,
  TopCustomerItem,
  TopProductItem,
} from "./types";

const LOW_STOCK_DEFAULT_LIMIT = 10;
const TOP_PRODUCTS_DEFAULT_LIMIT = 8;
const RECENT_ORDERS_DEFAULT_LIMIT = 10;

type Totals = {
  revenue: number;
  netRevenue: number;
  merchandiseRevenue: number;
  orders: number;
  units: number;
  discountTotal: number;
  taxTotal: number;
  shippingTotal: number;
  refundTotal: number;
};

const EMPTY_TOTALS: Totals = {
  revenue: 0,
  netRevenue: 0,
  merchandiseRevenue: 0,
  orders: 0,
  units: 0,
  discountTotal: 0,
  taxTotal: 0,
  shippingTotal: 0,
  refundTotal: 0,
};

export async function getKpiSummary(
  models: TenantModels,
  range: DateRange
): Promise<KpiSummary> {
  const { Order, Customer, WholesaleRequest } = models;
  const previous = previousRange(range);

  const [facetResult, totalCustomers, wholesalePendingCount, newVsReturning] = await Promise.all([
    Order.aggregate(kpiFacetPipeline(range, previous)),
    Customer.countDocuments(),
    WholesaleRequest.countDocuments({ status: "pending" }),
    Order.aggregate(newVsReturningPipeline(range, Customer.collection.name)),
  ]);

  const current: Totals = facetResult?.[0]?.current?.[0] ?? EMPTY_TOTALS;
  const prev: Totals = facetResult?.[0]?.previous?.[0] ?? EMPTY_TOTALS;

  const aov = current.orders > 0 ? current.revenue / current.orders : 0;
  const aovPrevious = prev.orders > 0 ? prev.revenue / prev.orders : 0;

  const newCustomers =
    (newVsReturning as any[]).find((r) => r._id === "new")?.customers ?? 0;
  const returningCustomers =
    (newVsReturning as any[]).find((r) => r._id === "returning")?.customers ?? 0;

  return {
    revenue: current.revenue,
    revenuePrevious: prev.revenue,
    revenueChangePercent: percentChange(current.revenue, prev.revenue),
    netRevenue: current.netRevenue,
    orders: current.orders,
    ordersPrevious: prev.orders,
    ordersChangePercent: percentChange(current.orders, prev.orders),
    units: current.units,
    aov,
    aovPrevious,
    aovChangePercent: percentChange(aov, aovPrevious),
    newCustomers,
    returningCustomers,
    discountTotal: current.discountTotal,
    taxTotal: current.taxTotal,
    shippingTotal: current.shippingTotal,
    refundTotal: current.refundTotal,
    refundRate: current.revenue > 0 ? (current.refundTotal / current.revenue) * 100 : 0,
    totalCustomers,
    wholesalePending: wholesalePendingCount,
  };
}

/** Fills gaps so the chart never shows a hole for a bucket with zero orders. */
function fillDailySeries(
  points: Map<string, RevenueSeriesPoint>,
  range: DateRange
): RevenueSeriesPoint[] {
  const days: Date[] = eachDayOfInterval({ start: range.start, end: range.end });
  return days.map((d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return (
      points.get(key) ?? {
        date: key,
        label: format(d, "MMM d"),
        revenue: 0,
        netRevenue: 0,
        orders: 0,
        units: 0,
      }
    );
  });
}

export async function getRevenueSeries(
  models: TenantModels,
  range: DateRange
): Promise<RevenueSeriesPoint[]> {
  const granularity = granularityFor(range);
  const rows = await models.Order.aggregate(revenueSeriesPipeline(range, granularity));

  const points = new Map<string, RevenueSeriesPoint>();
  for (const row of rows as any[]) {
    const date = new Date(row.firstDate);
    points.set(row._id, {
      date: row._id,
      label:
        granularity === "day"
          ? format(date, "MMM d")
          : granularity === "week"
            ? `Wk of ${format(date, "MMM d")}`
            : format(date, "MMM yyyy"),
      revenue: row.revenue ?? 0,
      netRevenue: row.netRevenue ?? 0,
      orders: row.orders ?? 0,
      units: row.units ?? 0,
    });
  }

  if (granularity === "day") return fillDailySeries(points, range);
  return Array.from(points.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getRecentOrders(
  models: TenantModels,
  limit = RECENT_ORDERS_DEFAULT_LIMIT
): Promise<RecentOrderItem[]> {
  const rows = await models.Order.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("_id totalAmount status paymentStatus customerEmail createdAt")
    .lean();

  return (rows as any[]).map((o) => ({
    _id: o._id.toString(),
    shortId: o._id.toString().slice(-6).toUpperCase(),
    totalAmount: o.totalAmount || 0,
    status: o.status || "Pending",
    paymentStatus: o.paymentStatus || "Pending",
    customerEmail: o.customerEmail,
    createdAt: o.createdAt,
  }));
}

const FULFILLMENT_STATUSES = [
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
];

export async function getOrderStatusBreakdown(
  models: TenantModels,
  range: DateRange
): Promise<OrderStatusBreakdown[]> {
  const rows = await models.Order.aggregate(orderStatusBreakdownPipeline(range));
  return FULFILLMENT_STATUSES.map((status) => ({
    status,
    count: (rows as any[]).find((r) => r._id === status)?.count ?? 0,
  }));
}

export async function getChannelSplit(
  models: TenantModels,
  range: DateRange
): Promise<ChannelSplitItem[]> {
  const rows = await models.Order.aggregate(channelSplitPipeline(range));
  return (rows as any[]).map((r) => ({
    channel: r._id ?? "web",
    orders: r.orders ?? 0,
    revenue: r.revenue ?? 0,
  }));
}

export async function getPaymentMethodSplit(
  models: TenantModels,
  range: DateRange
): Promise<PaymentMethodItem[]> {
  const rows = await models.Order.aggregate(paymentMethodPipeline(range));
  return (rows as any[]).map((r) => ({
    method: r._id ?? "Unknown",
    orders: r.orders ?? 0,
    revenue: r.revenue ?? 0,
  }));
}

export async function getTopProducts(
  models: TenantModels,
  range: DateRange,
  limit = TOP_PRODUCTS_DEFAULT_LIMIT
): Promise<TopProductItem[]> {
  const rows = await models.Order.aggregate(topProductsPipeline(range, limit));
  return (rows as any[]).map((r) => ({
    productId: r.productId ? r.productId.toString() : null,
    title: r.title || "Unknown item",
    image: r.image ?? null,
    quantitySold: r.quantitySold ?? 0,
    revenue: r.revenue ?? 0,
    orders: r.orders ?? 0,
  }));
}

export async function getCategoryPerformance(
  models: TenantModels,
  range: DateRange
): Promise<CategoryPerformanceItem[]> {
  const rows = await models.Order.aggregate(
    categoryPerformancePipeline(range, models.Product.collection.name)
  );
  return (rows as any[]).map((r) => ({
    category: r._id.category ?? "Uncategorized",
    subcategory: r._id.subcategory ?? null,
    revenue: r.revenue ?? 0,
    quantitySold: r.quantitySold ?? 0,
    productCount: Array.isArray(r.productIds) ? r.productIds.length : 0,
  }));
}

export async function getInventorySummary(models: TenantModels): Promise<InventorySummary> {
  const rows = await models.Product.aggregate(inventorySummaryPipeline());
  const r = rows?.[0];
  return {
    totalStockUnits: r?.totalStockUnits ?? 0,
    totalStockValue: r?.totalStockValue ?? 0,
    outOfStockCount: r?.outOfStockCount ?? 0,
    lowStockCount: r?.lowStockCount ?? 0,
  };
}

export async function getLowStockProducts(
  models: TenantModels,
  limit = LOW_STOCK_DEFAULT_LIMIT
): Promise<LowStockProduct[]> {
  const rows = await models.Product.find({
    archivedAt: { $exists: false },
    $expr: { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 10] }] },
  })
    .select("_id title stock lowStockThreshold")
    .sort({ stock: 1 })
    .limit(limit)
    .lean();

  return (rows as any[]).map((p) => ({
    _id: p._id.toString(),
    title: p.title || "Untitled",
    stock: p.stock ?? 0,
    lowStockThreshold: p.lowStockThreshold ?? 10,
  }));
}

export async function getTopCustomers(
  models: TenantModels,
  limit = 10
): Promise<TopCustomerItem[]> {
  const rows = await models.Customer.find()
    .sort({ totalSpent: -1 })
    .limit(limit)
    .select("_id name email totalOrders totalSpent lastOrderAt")
    .lean();

  return (rows as any[]).map((c) => ({
    _id: c._id.toString(),
    name: c.name || "Unnamed",
    email: c.email,
    totalOrders: c.totalOrders ?? 0,
    totalSpent: c.totalSpent ?? 0,
    lastOrderAt: c.lastOrderAt ?? null,
  }));
}

export async function getNewVsReturning(
  models: TenantModels,
  range: DateRange
): Promise<{ newCustomers: number; returningCustomers: number; unknown: number }> {
  const rows = await models.Order.aggregate(
    newVsReturningPipeline(range, models.Customer.collection.name)
  );
  const find = (id: string) => (rows as any[]).find((r) => r._id === id)?.customers ?? 0;
  return {
    newCustomers: find("new"),
    returningCustomers: find("returning"),
    unknown: find("unknown"),
  };
}

/** Composed summary for the dashboard home page - one Promise.all of the
 * queries above, replacing the JS-side reduce in the old lib/actions/dashboard.ts. */
export async function getDashboardSummary(
  models: TenantModels,
  period: DashboardPeriod,
  range: DateRange
): Promise<DashboardSummary & { period: DashboardPeriod }> {
  const [kpis, revenueSeries, recentOrders, orderStatusBreakdown, topProducts, lowStockProducts, channelSplit] =
    await Promise.all([
      getKpiSummary(models, range),
      getRevenueSeries(models, range),
      getRecentOrders(models, RECENT_ORDERS_DEFAULT_LIMIT),
      getOrderStatusBreakdown(models, range),
      getTopProducts(models, range, TOP_PRODUCTS_DEFAULT_LIMIT),
      getLowStockProducts(models, LOW_STOCK_DEFAULT_LIMIT),
      getChannelSplit(models, range),
    ]);

  return {
    period,
    kpis,
    revenueSeries,
    recentOrders,
    orderStatusBreakdown,
    topProducts,
    lowStockProducts,
    channelSplit,
  };
}
