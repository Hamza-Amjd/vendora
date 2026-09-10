"use client";

import { OrderDataTable } from "@/components/orders/OrderDataTable";
import Loader from "@/components/custom ui/Loader";
import { getColumns, renderOrderCard } from "@/components/orders/OrderColumns";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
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

const Orders = () => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const { region } = useMoney();
  const columns = useMemo(() => getColumns(region), [region]);

  const stats = useMemo(() => {
    const fulfillment = { ...emptyFulfillment };
    const payment = { ...emptyPayment };

    for (const order of orders) {
      const fulfillmentKey = String(order.fulfillmentStatus || "Pending").toLowerCase();
      if (fulfillmentKey in fulfillment) {
        fulfillment[fulfillmentKey as keyof typeof fulfillment] += 1;
      }

      const paymentStatus = order.paymentStatus || "Pending";
      if (paymentStatus === "Paid") payment.paid += 1;
      else if (paymentStatus === "Refunded") payment.refunded += 1;
      else if (paymentStatus === "Failed") payment.failed += 1;
      else payment.paymentPending += 1;
    }

    return { total: orders.length, fulfillment, payment };
  }, [orders]);

  const getOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) {
        toast.error("Failed to load orders");
        setOrders([]);
        return;
      }
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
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
        <Button variant="outline" onClick={handleRefresh} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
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
              <div className="text-2xl font-bold text-green-600">{stats.payment?.paid ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.payment?.paymentPending ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Processing</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{(stats.fulfillment?.processing ?? 0) + (stats.fulfillment?.pending ?? 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Shipped</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.fulfillment?.shipped ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Delivered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.fulfillment?.delivered ?? 0}</div>
            </CardContent>
          </Card>
        </div>

      {loading ? (
        <Loader />
      ) : (
        <OrderDataTable
          columns={columns}
          data={orders}
          searchKey="_id"
          onRefresh={getOrders}
          renderCard={(order) => renderOrderCard(order, region)}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Orders;