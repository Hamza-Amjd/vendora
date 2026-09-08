import { connectToDB } from "../mongoDB";
import Order from "../models/Order";
import Customer from "../models/Customer";
import Product from "../models/Product";
import WholesaleRequest from "../models/WholesaleRequest";
import { subDays, startOfDay, endOfDay, startOfWeek } from "date-fns";

const LOW_STOCK_THRESHOLD = 10;
const TOP_PRODUCTS_LIMIT = 8;
const RECENT_ORDERS_LIMIT = 10;

export type DashboardPeriod = "7" | "30" | "90";

function getPeriodRange(period: DashboardPeriod): { start: Date; end: Date } {
  const end = endOfDay(new Date());
  const start = startOfDay(subDays(end, parseInt(period, 10) - 1));
  return { start, end };
}

function getPreviousPeriodRange(period: DashboardPeriod): { start: Date; end: Date } {
  const { start, end } = getPeriodRange(period);
  const days = Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return {
    start: startOfDay(subDays(start, days)),
    end: endOfDay(subDays(start, 1)),
  };
}

export interface DashboardKpis {
  revenue: number;
  revenuePrevious: number;
  revenueChangePercent: number;
  orders: number;
  ordersPrevious: number;
  ordersChangePercent: number;
  aov: number;
  totalCustomers: number;
  wholesalePending: number;
}

export interface RevenueTimeSeriesPoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface RecentOrderItem {
  _id: string;
  shortId: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  createdAt: Date;
}

export interface OrderStatusBreakdown {
  status: string;
  count: number;
}

export interface TopProductItem {
  title: string;
  productId: string | null;
  quantitySold: number;
  revenue: number;
}

export interface LowStockProduct {
  _id: string;
  title: string;
  stock: number;
}

export interface DashboardSummary {
  kpis: DashboardKpis;
  revenueTimeSeries: RevenueTimeSeriesPoint[];
  recentOrders: RecentOrderItem[];
  orderStatusBreakdown: OrderStatusBreakdown[];
  topProducts: TopProductItem[];
  lowStockProducts: LowStockProduct[];
}

export async function getDashboardSummary(
  period: DashboardPeriod = "30"
): Promise<DashboardSummary> {
  await connectToDB();

  const { start, end } = getPeriodRange(period);
  const prev = getPreviousPeriodRange(period);

  const [
    ordersInPeriod,
    ordersPreviousPeriod,
    allOrdersForSeries,
    recentOrdersRaw,
    totalCustomers,
    wholesalePendingCount,
    statusCounts,
    lowStockProducts,
  ] = await Promise.all([
    Order.find({
      createdAt: { $gte: start, $lte: end },
      paymentStatus: "Paid",
    }).lean(),
    Order.find({
      createdAt: { $gte: prev.start, $lte: prev.end },
      paymentStatus: "Paid",
    }).lean(),
    Order.find({
      createdAt: { $gte: start, $lte: end },
      paymentStatus: "Paid",
    }).lean(),
    Order.find()
      .sort({ createdAt: -1 })
      .limit(RECENT_ORDERS_LIMIT)
      .select("_id totalAmount status paymentStatus createdAt")
      .lean(),
    Customer.countDocuments(),
    WholesaleRequest.countDocuments({ status: "pending" }),
    Order.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Product.find({ stock: { $lte: LOW_STOCK_THRESHOLD } })
      .select("_id title stock")
      .sort({ stock: 1 })
      .limit(10)
      .lean(),
  ]);

  const revenue = ordersInPeriod.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
  const revenuePrevious = ordersPreviousPeriod.reduce(
    (sum: number, o: any) => sum + (o.totalAmount || 0),
    0
  );
  const orders = ordersInPeriod.length;
  const ordersPrev = ordersPreviousPeriod.length;

  const revenueChangePercent =
    revenuePrevious > 0 ? ((revenue - revenuePrevious) / revenuePrevious) * 100 : (revenue > 0 ? 100 : 0);
  const ordersChangePercent =
    ordersPrev > 0 ? ((orders - ordersPrev) / ordersPrev) * 100 : (orders > 0 ? 100 : 0);

  const kpis: DashboardKpis = {
    revenue,
    revenuePrevious,
    revenueChangePercent,
    orders,
    ordersPrevious: ordersPrev,
    ordersChangePercent,
    aov: orders > 0 ? revenue / orders : 0,
    totalCustomers,
    wholesalePending: wholesalePendingCount,
  };

  const revenueTimeSeries = buildRevenueTimeSeries(allOrdersForSeries, period, start, end);

  const recentOrders: RecentOrderItem[] = recentOrdersRaw.map((o: any) => ({
    _id: o._id.toString(),
    shortId: o._id.toString().slice(-6).toUpperCase(),
    totalAmount: o.totalAmount || 0,
    status: o.status || "Pending",
    paymentStatus: o.paymentStatus || "Pending",
    createdAt: o.createdAt,
  }));

  const orderStatusBreakdown: OrderStatusBreakdown[] = [
    "Pending",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
    "Returned",
  ].map((status) => ({
    status,
    count: statusCounts.find((s: any) => s._id === status)?.count ?? 0,
  }));

  const topProducts = buildTopProducts(ordersInPeriod);

  const lowStockProductsList: LowStockProduct[] = lowStockProducts.map((p: any) => ({
    _id: p._id.toString(),
    title: p.title || "Untitled",
    stock: p.stock ?? 0,
  }));

  return {
    kpis,
    revenueTimeSeries,
    recentOrders,
    orderStatusBreakdown,
    topProducts,
    lowStockProducts: lowStockProductsList,
  };
}

function buildRevenueTimeSeries(
  orders: any[],
  period: DashboardPeriod,
  rangeStart: Date,
  rangeEnd: Date
): RevenueTimeSeriesPoint[] {
  const points: Record<string, { revenue: number; orders: number }> = {};

  if (period === "7") {
    for (let i = 0; i < 7; i++) {
      const d = startOfDay(subDays(rangeEnd, 6 - i));
      const key = d.toISOString().slice(0, 10);
      points[key] = { revenue: 0, orders: 0 };
    }
    orders.forEach((o: any) => {
      const d = new Date(o.createdAt);
      const key = startOfDay(d).toISOString().slice(0, 10);
      if (points[key]) {
        points[key].revenue += o.totalAmount || 0;
        points[key].orders += 1;
      }
    });
  } else {
    const weeks: Date[] = [];
    let w = startOfWeek(rangeStart, { weekStartsOn: 1 });
    const endWeek = startOfWeek(rangeEnd, { weekStartsOn: 1 });
    while (w.getTime() <= endWeek.getTime()) {
      weeks.push(w);
      w = new Date(w.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
    weeks.forEach((weekStart) => {
      const key = weekStart.toISOString().slice(0, 10);
      points[key] = { revenue: 0, orders: 0 };
    });
    orders.forEach((o: any) => {
      const d = new Date(o.createdAt);
      const weekStart = startOfWeek(d, { weekStartsOn: 1 });
      const key = weekStart.toISOString().slice(0, 10);
      if (points[key]) {
        points[key].revenue += o.totalAmount || 0;
        points[key].orders += 1;
      }
    });
  }

  return Object.entries(points)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { revenue, orders }]) => ({
      date,
      revenue,
      orders,
    }));
}

function buildTopProducts(orders: any[]): TopProductItem[] {
  const map = new Map<string, { title: string; productId: string | null; quantity: number; revenue: number }>();

  orders.forEach((order: any) => {
    (order.products || []).forEach((line: any) => {
      const title = line.title || line.customName || "Unknown";
      const productId = line.product ? line.product.toString() : null;
      const key = productId || title;
      const qty = line.quantity || 0;
      const price = line.price || 0;
      const revenue = qty * price;

      if (!map.has(key)) {
        map.set(key, { title, productId, quantity: 0, revenue: 0 });
      }
      const entry = map.get(key)!;
      entry.quantity += qty;
      entry.revenue += revenue;
    });
  });

  return Array.from(map.values())
    .map((v) => ({
      title: v.title,
      productId: v.productId,
      quantitySold: v.quantity,
      revenue: v.revenue,
    }))
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, TOP_PRODUCTS_LIMIT);
}
