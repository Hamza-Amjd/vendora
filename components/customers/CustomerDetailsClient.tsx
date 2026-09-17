"use client";

import Link from "next/link";
import DetailPageShell from "@/components/layout/DetailPageShell";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MapPin, Phone, Mail, User, ShoppingBag } from "lucide-react";


const fulfillmentStyles: Record<string, string> = {
  Delivered: "bg-green-600 text-white",
  Shipped: "bg-blue-600 text-white",
  Processing: "bg-blue-500 text-white",
  Pending: "bg-amber-500 text-white",
  Cancelled: "bg-red-600 text-white",
  Returned: "bg-orange-600 text-white",
};

const paymentStyles: Record<string, string> = {
  Paid: "bg-green-600 text-white",
  Pending: "bg-amber-500 text-white",
  Failed: "bg-red-600 text-white",
  Refunded: "bg-slate-500 text-white",
};

interface OrderRow {
  _id: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  products: { quantity: number }[];
}

interface CustomerDetailsClientProps {
  customer: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    address?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
    totalOrders: number;
    totalSpent: number;
    createdAt?: string;
    updatedAt?: string;
  };
  orders: OrderRow[];
}

const sectionClass = "rounded-xl border border-border bg-card p-5 shadow-sm";
const sectionTitle = "mb-4 flex items-center gap-2 text-lg font-semibold text-foreground";

export function CustomerDetailsClient({ customer, orders }: CustomerDetailsClientProps) {
  const { money: formatCad, date } = useMoney();
  const formatDate = (d: string | Date) => date(d, { dateStyle: "short", timeStyle: "short" });
  const addr = customer.address;
  const fullAddress = addr
    ? [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode, addr.country]
        .filter(Boolean)
        .join(", ")
    : null;

  const itemCount = (order: OrderRow) =>
    order.products?.reduce((sum: number, p: { quantity: number }) => sum + (p.quantity || 0), 0) ?? 0;

  return (
    <DetailPageShell
      title={customer.name || "Customer"}
      subtitle={customer.email}
      backHref="/customers"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className={sectionClass}>
          <h2 className={sectionTitle}>
            <User className="h-5 w-5 text-muted-foreground" />
            Contact &amp; address
          </h2>
          <div className="space-y-4 text-sm text-foreground">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>{customer.email}</span>
            </div>
            {customer.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{customer.phone}</span>
              </div>
            )}
            {fullAddress && (
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{fullAddress}</span>
              </div>
            )}
            {!fullAddress && !customer.phone && (
              <p className="text-muted-foreground">No address or phone on file.</p>
            )}
          </div>
        </div>

        <div className={sectionClass}>
          <h2 className={sectionTitle}>
            <ShoppingBag className="h-5 w-5 text-muted-foreground" />
            Summary
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total orders</span>
              <span className="font-medium text-foreground">{customer.totalOrders}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total spent</span>
              <span className="font-medium text-foreground">{formatCad(customer.totalSpent ?? 0)}</span>
            </div>
            {customer.createdAt && (
              <div className="flex justify-between border-t border-border pt-2">
                <span className="text-muted-foreground">First seen</span>
                <span className="text-foreground">{formatDate(customer.createdAt)}</span>
              </div>
            )}
            {customer.updatedAt && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last updated</span>
                <span className="text-foreground">{formatDate(customer.updatedAt)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="mb-4 text-lg font-semibold text-foreground">Orders</h2>
        {orders.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead>Order</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Fulfillment</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order._id}>
                    <TableCell>
                      <Link
                        href={`/orders/${order._id}`}
                        className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        #{String(order._id).slice(-6).toUpperCase()}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                    <TableCell>
                      <Badge
                        className={fulfillmentStyles[order.status] ?? "bg-gray-400 text-white"}
                      >
                        {order.status || "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={paymentStyles[order.paymentStatus] ?? "bg-gray-400 text-white"}
                      >
                        {order.paymentStatus || "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{itemCount(order)}</TableCell>
                    <TableCell className="text-right font-medium text-foreground">
                      {formatCad(Number(order.totalAmount) || 0)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </DetailPageShell>
  );
}
