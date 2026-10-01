"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { OrderColumnType } from "@/lib/types";
import { formatMoney, formatStoreDate, type Region } from "@/lib/currency";

const dateTime = (d: string, region: Region) =>
  formatStoreDate(d, region.locale, { dateStyle: "short", timeStyle: "short" });

export function renderOrderCard(order: OrderColumnType, region: Region) {
  const paymentStyles: Record<string, string> = {
    Paid: "bg-green-600 text-white",
    Pending: "bg-amber-500 text-white",
    Failed: "bg-red-600 text-white",
    Refunded: "bg-slate-500 text-white",
  };
  const fulfillmentStyles: Record<string, string> = {
    Delivered: "bg-green-600 text-white",
    Shipped: "bg-blue-600 text-white",
    Processing: "bg-blue-500 text-white",
    Pending: "bg-amber-500 text-white",
    Cancelled: "bg-red-600 text-white",
    Returned: "bg-orange-600 text-white",
  };
  const fulfillment = order.fulfillmentStatus || "Pending";

  return (
    <Link href={`/orders/${order._id}`} className="block space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-foreground">#{order._id.slice(-6).toUpperCase()}</p>
          <p className="text-sm text-foreground">{order.customer}</p>
          <p className="text-xs text-muted-foreground">{order.email}</p>
        </div>
        <p className="font-semibold text-foreground">{formatMoney(Number(order.totalAmount), region)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${paymentStyles[order.paymentStatus] ?? "bg-gray-400 text-white"}`}>
          {order.paymentStatus}
        </span>
        <span className="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium border border-border bg-muted text-foreground">
          {order.paymentMethod?.toLowerCase().includes("manual") ||
          order.paymentMethod?.toLowerCase().includes("transfer") ||
          order.paymentMethod?.toLowerCase().includes("bank")
            ? "🏦 E-Transfer"
            : "💳 Stripe"}
        </span>
        {order.hasPaymentProof && (
          <span className="inline-block rounded-full px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
            📸 Proof
          </span>
        )}
        <span className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${fulfillmentStyles[fulfillment] ?? "bg-gray-400 text-white"}`}>
          {fulfillment}
        </span>
        <span className="text-xs text-muted-foreground">
          {order.originalCreatedAt
            ? dateTime(new Date(order.originalCreatedAt).toISOString(), region)
            : order.createdAt}
        </span>
      </div>
    </Link>
  );
}

export function getColumns(region: Region): ColumnDef<OrderColumnType>[] {
  return [
  {
    accessorKey: "_id",
    header: "Order ID",
    cell: ({ row }) => {
      return (
        <Link
          href={`/orders/${row.original._id}`}
          className="hover:text-red-1 text-blue-1 font-bold"
        >
          #{row.original._id.slice(-6).toUpperCase()}
        </Link>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: "Date & Time",
    meta: { hideOnMobile: true },
    cell: ({ row }) => (
      <span>{row.original.originalCreatedAt ? dateTime(new Date(row.original.originalCreatedAt).toISOString(), region) : row.original.createdAt}</span>
    ),
  },
  {
    accessorKey: "customer",
    header: "Customer",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium text-foreground">{row.original.customer}</span>
        <span className="text-xs text-muted-foreground">{row.original.email}</span>
      </div>
    ),
  },
  {
    accessorKey: "paymentStatus",
    header: "Payment",
    cell: ({ row }) => {
      const status = row.original.paymentStatus;
      const method = row.original.paymentMethod || "Stripe";
      const isManual =
        method.toLowerCase().includes("manual") ||
        method.toLowerCase().includes("transfer") ||
        method.toLowerCase().includes("bank");
      const paymentStyles: Record<string, string> = {
        Paid: "bg-green-600 text-white",
        Pending: "bg-amber-500 text-white",
        Failed: "bg-red-600 text-white",
        Refunded: "bg-slate-500 text-white",
      };
      const colorClass = paymentStyles[status] ?? "bg-gray-400 text-white";

      return (
        <div className="flex flex-col gap-1 items-start">
          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${colorClass}`}>
            {status}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium rounded px-1.5 py-0.5 ${
              isManual
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-300/40"
                : "bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-300/40"
            }`}
          >
            {isManual ? "E-Transfer" : "Stripe"}
          </span>
          {isManual && row.original.hasPaymentProof && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-semibold bg-emerald-50 dark:bg-emerald-950/40 px-1 rounded border border-emerald-200">
              📸 Proof
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "fulfillmentStatus",
    header: "Fulfillment",
    cell: ({ row }) => {
      const status = row.original.fulfillmentStatus || "Pending";
      const fulfillmentStyles: Record<string, string> = {
        Delivered: "bg-green-600 text-white",
        Shipped: "bg-blue-600 text-white",
        Processing: "bg-blue-500 text-white",
        Pending: "bg-amber-500 text-white",
        Cancelled: "bg-red-600 text-white",
        Returned: "bg-orange-600 text-white",
      };
      const colorClass = fulfillmentStyles[status] ?? "bg-gray-400 text-white";

      return (
        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${colorClass}`}>
          {status}
        </span>
      );
    },
  },
  {
    accessorKey: "totalAmount",
    header: "Total",
    cell: ({ row }) => (
      <span className="font-bold">
        {formatMoney(Number(row.original.totalAmount), region)}
      </span>
    )
  },
  {
    accessorKey: "itemCount",
    header: "Items",
    meta: { hideOnMobile: true },
  },
  ];
}
