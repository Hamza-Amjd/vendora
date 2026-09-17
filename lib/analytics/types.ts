export interface KpiSummary {
  revenue: number;
  revenuePrevious: number;
  revenueChangePercent: number;
  netRevenue: number;
  orders: number;
  ordersPrevious: number;
  ordersChangePercent: number;
  units: number;
  aov: number;
  aovPrevious: number;
  aovChangePercent: number;
  newCustomers: number;
  returningCustomers: number;
  discountTotal: number;
  taxTotal: number;
  shippingTotal: number;
  refundTotal: number;
  refundRate: number;
  totalCustomers: number;
  wholesalePending: number;
}

export interface RevenueSeriesPoint {
  date: string;
  label: string;
  revenue: number;
  netRevenue: number;
  orders: number;
  units: number;
}

export interface RecentOrderItem {
  _id: string;
  shortId: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  customerEmail?: string;
  createdAt: Date;
}

export interface OrderStatusBreakdown {
  status: string;
  count: number;
}

export interface ChannelSplitItem {
  channel: string;
  orders: number;
  revenue: number;
}

export interface PaymentMethodItem {
  method: string;
  orders: number;
  revenue: number;
}

export interface TopProductItem {
  productId: string | null;
  title: string;
  image?: string | null;
  quantitySold: number;
  revenue: number;
  orders: number;
}

export interface CategoryPerformanceItem {
  category: string;
  subcategory?: string | null;
  revenue: number;
  quantitySold: number;
  productCount: number;
}

export interface LowStockProduct {
  _id: string;
  title: string;
  stock: number;
  lowStockThreshold: number;
}

export interface InventorySummary {
  totalStockUnits: number;
  totalStockValue: number;
  outOfStockCount: number;
  lowStockCount: number;
}

export interface TopCustomerItem {
  _id: string;
  name: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: Date | null;
}

export interface NewVsReturningPoint {
  date: string;
  label: string;
  newCustomers: number;
  returningCustomers: number;
}

export interface DashboardSummary {
  kpis: KpiSummary;
  revenueSeries: RevenueSeriesPoint[];
  recentOrders: RecentOrderItem[];
  orderStatusBreakdown: OrderStatusBreakdown[];
  topProducts: TopProductItem[];
  lowStockProducts: LowStockProduct[];
  channelSplit: ChannelSplitItem[];
}
