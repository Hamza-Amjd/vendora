"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";

import EntityThumbnail from "../custom ui/EntityThumbnail";
import { CustomerType } from "@/lib/types";
import { formatMoney, type Region } from "@/lib/currency";

export function renderCustomerCard(customer: CustomerType, region: Region) {
  return (
    <Link href={`/customers/${customer._id}`} className="flex items-center gap-3">
      <EntityThumbnail
        alt={customer.name || customer.email || "Customer"}
        isAvatar
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{customer.name || "N/A"}</p>
        <p className="truncate text-xs text-muted-foreground">{customer.email}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {customer.totalOrders} orders · {formatMoney(customer.totalSpent || 0, region)}
        </p>
      </div>
      <span className="text-sm font-medium text-green-700">View</span>
    </Link>
  );
}

export function getColumns(region: Region): ColumnDef<CustomerType>[] {
  return [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <EntityThumbnail
          alt={row.original.name || row.original.email || "Customer"}
          isAvatar
        />
        <span className="font-medium">{row.original.name || "N/A"}</span>
      </div>
    ),
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "phone",
    header: "Phone",
    meta: { hideOnMobile: true },
  },
  {
    accessorKey: "totalOrders",
    header: "Orders",
  },
  {
    accessorKey: "totalSpent",
    header: "Total Spent",
    cell: ({ row }) => formatMoney(row.original.totalSpent || 0, region),
  },
  {
    accessorKey: "address",
    header: "Full Address",
    meta: { hideOnMobile: true },
    cell: ({ row }) => {
      const addr = row.original.address;
      if (!addr) return "N/A";
      return `${addr.line1 || ""}${addr.line2 ? `, ${addr.line2}` : ""}, ${addr.city || ""}, ${addr.state || ""} ${addr.postalCode || ""}, ${addr.country || ""}`;
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <Link
        href={`/customers/${row.original._id}`}
        className="font-medium text-green-700 hover:underline"
      >
        View
      </Link>
    ),
  },
  ];
}
