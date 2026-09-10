"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";

import Delete from "../custom ui/Delete";
import EntityThumbnail from "../custom ui/EntityThumbnail";
import { CategoryType } from "@/lib/types";
import { PRODUCT_KIND_LABELS } from "@/lib/product-kind";

export function renderCategoryCard(category: CategoryType) {
  return (
    <div className="flex items-center gap-3">
      <EntityThumbnail src={category.image} alt={category.name} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/categories/${category._id}`}
          className="font-semibold text-slate-900 hover:text-green-700"
        >
          {category.name}
        </Link>
        {category.type && category.type !== "standard" ? (
          <p className="text-xs text-slate-500">{PRODUCT_KIND_LABELS[category.type]}</p>
        ) : null}
        {category.subs?.length ? (
          <p className="text-xs text-slate-500 truncate">{category.subs.join(", ")}</p>
        ) : null}
      </div>
      <Delete item="category" id={category._id} />
    </div>
  );
}

export const columns: ColumnDef<CategoryType>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <EntityThumbnail src={row.original.image} alt={row.original.name} />
        <Link
          href={`/categories/${row.original._id}`}
          className="font-medium text-slate-900 hover:text-green-700"
        >
          {row.original.name}
        </Link>
      </div>
    ),
  },
  {
    accessorKey: "type",
    header: "Type",
    meta: { hideOnMobile: true },
    cell: ({ row }) => PRODUCT_KIND_LABELS[row.original.type || "standard"],
  },
  {
    accessorKey: "subs",
    header: "Subcategories",
    meta: { hideOnMobile: true },
    cell: ({ row }) => row.original.subs?.join(", ") || "—",
  },
  {
    id: "actions",
    cell: ({ row }) => <Delete item="category" id={row.original._id} />,
  },
];
