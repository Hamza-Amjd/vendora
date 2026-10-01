"use client";

import { OrderDataTable } from "@/components/orders/OrderDataTable";
import Loader from "@/components/custom ui/Loader";
import { getColumns, renderOrderCard } from "@/components/orders/OrderColumns";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw, Flag } from "lucide-react";
import toast from "react-hot-toast";
import { useEffect, useState, useCallback, useMemo } from "react";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const emptyFulfillment = {
  pending: 0,
  processing: 0,
  shipped: 0,
  delivered: 0,
  cancelled: 0,
  returned: 0,
};

const emptyPayment = {
  paid: 0,
  paymentPending: 0,
  refunded: 0,
  failed: 0,
};

type OrderStats = {
  total: number;
  fulfillment: typeof emptyFulfillment;
  payment: typeof emptyPayment;
};

// "campaign-review"/"repeat-customer-suspect" — set by the webhook when a
// first-order campaign's email didn't match what Stripe charged, or
// matched a different email's phone/address. See docs/campaigns.md.
const FLAG_TAGS = ["campaign-review", "repeat-customer-suspect"];

const Orders = () => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  // Server-computed, via /api/orders/stats - counts across the WHOLE table,
  // not just the currently loaded/filtered page, so they stay correct
  // regardless of what the table view is showing.
  const [stats, setStats] = useState<OrderStats>({
    total: 0,
    fulfillment: emptyFulfillment,
    payment: emptyPayment,
  });
  const { region } = useMoney();
  const columns = useMemo(() => getColumns(region), [region]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const flaggedCount = useMemo(
    () => orders.filter((o) => Array.isArray(o?.tags) && o.tags.some((t: string) => FLAG_TAGS.includes(t))).length,
    [orders]
  );
  const visibleOrders = useMemo(
    () => (flaggedOnly ? orders.filter((o) => Array.isArray(o?.tags) && o.tags.some((t: string) => FLAG_TAGS.includes(t))) : orders),
    [orders, flaggedOnly]
  );

  const getOrders = useCallback(async () => {
    try {
      setLoading(true);
      const [ordersRes, statsRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/orders/stats", { cache: "no-store" }),
      ]);
      if (!ordersRes.ok) {
        toast.error("Failed to load orders");
        setOrders([]);
      } else {
        const data = await ordersRes.json();
        setOrders(Array.isArray(data) ? data : []);
      }
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats({
          total: statsData.total ?? 0,
          fulfillment: { ...emptyFulfillment, ...statsData.fulfillment },
          payment: { ...emptyPayment, ...statsData.payment },
        });
      }
    } catch (err) {
      console.error("[orders_GET]", err);
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getOrders();
  }, [getOrders]);

  const handleRefresh = () => {
    getOrders();
    toast.success("Orders refreshed");
  };

  return (
    <DashboardPageFrame
      title="Orders"
      description="Manage and fulfill customer orders."
      action={
        <div className="flex items-center gap-2">
          {flaggedCount > 0 && (
            <Button variant={flaggedOnly ? "default" : "outline"} onClick={() => setFlaggedOnly((v) => !v)}>
              <Flag className="h-4 w-4 mr-2" />
              {flaggedOnly ? "Showing flagged" : `${flaggedCount} flagged`}
            </Button>
          )}
          <Button variant="outline" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      }
    >

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Paid</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{stats.payment?.paid ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">{stats.payment?.paymentPending ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Processing</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-info">{(stats.fulfillment?.processing ?? 0) + (stats.fulfillment?.pending ?? 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Shipped</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-7">{stats.fulfillment?.shipped ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Delivered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">{stats.fulfillment?.delivered ?? 0}</div>
            </CardContent>
          </Card>
        </div>

      {loading ? (
        <Loader />
      ) : (
        <OrderDataTable
          columns={columns}
          data={visibleOrders}
          searchKey="_id"
          onRefresh={getOrders}
          renderCard={(order) => renderOrderCard(order, region)}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Orders;