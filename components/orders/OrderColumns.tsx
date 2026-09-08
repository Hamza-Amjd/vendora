"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { OrderColumnType } from "@/lib/types";

const formatCad = (n: number) =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 }).format(n);
const formatDateEnCA = (d: string) =>
  new Date(d).toLocaleString("en-CA", { dateStyle: "short", timeStyle: "short" });

export const columns: ColumnDef<OrderColumnType>[] = [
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
    cell: ({ row }) => (
      <span>{row.original.originalCreatedAt ? formatDateEnCA(new Date(row.original.originalCreatedAt).toISOString()) : row.original.createdAt}</span>
    ),
  },
  {
    accessorKey: "customer",
    header: "Customer",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.customer}</span>
        <span className="text-small-medium text-grey-2">{row.original.email}</span>
      </div>
    ),
  },
  {
    accessorKey: "paymentStatus",
    header: "Payment",
    cell: ({ row }) => {
      const status = row.original.paymentStatus;
      const paymentStyles: Record<string, string> = {
        Paid: "bg-green-600 text-white",
        Pending: "bg-amber-500 text-white",
        Failed: "bg-red-600 text-white",
        Refunded: "bg-slate-500 text-white",
      };
      const colorClass = paymentStyles[status] ?? "bg-gray-400 text-white";

      return (
        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${colorClass}`}>
          {status}
        </span>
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
        {formatCad(Number(row.original.totalAmount))}
      </span>
    )
  },
  {
    accessorKey: "itemCount",
    header: "Items",
  },
];
