"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";

import { OrderDetailsClient } from "@/components/orders/OrderDetailsClient";
import Loader from "@/components/custom ui/Loader";
import DetailPageShell from "@/components/layout/DetailPageShell";
import { Button } from "@/components/ui/button";

const OrderDetailsPage = (props: { params: Promise<{ orderId: string }> }) => {
  const { orderId } = use(props.params);
  const [orderDetails, setOrderDetails] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      setLoading(true);
      setMissing(false);
      const res = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
      if (!res.ok) {
        setMissing(true);
        setOrderDetails(null);
        setCustomer(null);
        return;
      }
      const data = await res.json();
      if (!data?.orderDetails) {
        setMissing(true);
        return;
      }
      setOrderDetails(data.orderDetails);
      setCustomer(data.customer ?? null);
    } catch (err) {
      console.error("[orderId_GET]", err);
      setMissing(true);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <DetailPageShell title="Order" backHref="/orders">
        <Loader />
      </DetailPageShell>
    );
  }

  if (missing || !orderDetails) {
    return (
      <DetailPageShell title="Order not found" subtitle="This order may have been removed or the link is invalid." backHref="/orders">
        <Button asChild className="bg-slate-900 text-white hover:bg-slate-800">
          <Link href="/orders">Back to orders</Link>
        </Button>
      </DetailPageShell>
    );
  }

  return <OrderDetailsClient orderDetails={orderDetails} customer={customer} />;
};

export default OrderDetailsPage;
