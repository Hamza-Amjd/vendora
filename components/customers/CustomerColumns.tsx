"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { CustomerType } from "@/lib/types";

export const columns: ColumnDef<CustomerType>[] = [
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "phone",
    header: "Phone",
  },
  {
    accessorKey: "totalOrders",
    header: "Orders",
  },
  {
    accessorKey: "totalSpent",
    header: "Total Spent ($)",
    cell: ({ row }) => `$${(row.original.totalSpent || 0).toFixed(2)}`,
  },
  {
    accessorKey: "address",
    header: "Full Address",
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
        className="text-primary hover:underline font-medium"
      >
        View
      </Link>
    ),
  },
];
