"use client";

import { ColumnDef } from "@tanstack/react-table";
import Delete from "../custom ui/Delete";
import Link from "next/link";
import { ProductType } from "@/lib/types";

export const columns: ColumnDef<ProductType>[] = [
  {
    accessorKey: "title",
    header: "Title",
    cell: ({ row }) => (
      <Link
        href={`/products/${row.original._id}`}
        className="hover:text-red-1"
      >
        {row.original.title}
      </Link>
    ),
  },
  {
    accessorKey: "category",
    header: "Category",
  },
  {
    id: "sizes",
    header: "Sizes",
    cell: ({ row }) =>
      row.original.sizes?.length
        ? row.original.sizes.map((s) => s.name).join(", ")
        : (row.original as { weight?: string }).weight || "—",
  },
  {
    accessorKey: "isBundle",
    header: "Type",
    cell: ({ row }) => (row.original.isBundle ? "Bundle" : "Standard"),
  },
  {
    accessorKey: "collections",
    header: "Collections",
    cell: ({ row }) => row.original.collections.map((collection: any) => collection.title).join(", "),
  },
  {
    accessorKey: "price",
    header: "Price ($)",
  },
  {
    accessorKey: "discount",
    header: "Discount (%)",
    cell: ({ row }) => `${row.original.discount}%`,
  },
  {
    id: "actions",
    cell: ({ row }) => <Delete item="product" id={row.original._id} />,
  },
];
