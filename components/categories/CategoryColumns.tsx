"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";

import Delete from "../custom ui/Delete";
import EntityThumbnail from "../custom ui/EntityThumbnail";
import { CategoryType } from "@/lib/types";
import { PRODUCT_KIND_LABELS } from "@/lib/product-kind";

export function renderCategoryCard(category: CategoryType, showTypedFields = false) {
  const subs = category.subs?.length ? category.subs.join(", ") : "";
  return (
    <div className="flex items-center gap-3">
      <EntityThumbnail src={category.image} alt={category.name} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/categories/${category._id}`}
          className="font-semibold text-foreground hover:text-primary"
        >
          {category.name}
          {showTypedFields && category.type && category.type !== "standard"
            ? ` (${PRODUCT_KIND_LABELS[category.type]})`
            : ""}
        </Link>
        {showTypedFields && subs ? (
          <p className="text-xs text-muted-foreground truncate">{subs}</p>
        ) : null}
      </div>
      <Delete item="category" id={category._id} />
    </div>
  );
}

export function getCategoryColumns(showTypedFields = false): ColumnDef<CategoryType>[] {
  const columns: ColumnDef<CategoryType>[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <EntityThumbnail src={row.original.image} alt={row.original.name} />
          <Link
            href={`/categories/${row.original._id}`}
            className="font-medium text-foreground hover:text-primary"
          >
            {row.original.name}
          </Link>
        </div>
      ),
    },
  ];

  if (showTypedFields) {
    columns.push(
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
      }
    );
  }

  columns.push({
    id: "actions",
    cell: ({ row }) => <Delete item="category" id={row.original._id} />,
  });

  return columns;
}

/** @deprecated Use getCategoryColumns() so typed fields stay opt-in per store. */
export const columns = getCategoryColumns(false);
