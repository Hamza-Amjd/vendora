"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MoreHorizontal, Pencil } from "lucide-react";

import Delete from "../custom ui/Delete";
import EntityThumbnail from "../custom ui/EntityThumbnail";
import StockStepper from "../custom ui/StockStepper";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProductType } from "@/lib/types";
import { formatMoney, type Region } from "@/lib/currency";
import { PRODUCT_KIND_LABELS, type ProductKind } from "@/lib/product-kind";

function productKindLabel(product: ProductType): string {
  const parts: string[] = [];
  if (product.type && product.type !== "standard") {
    parts.push(PRODUCT_KIND_LABELS[product.type as ProductKind] || product.type);
  }
  if (product.isBundle) parts.push("Bundle");
  if (product.isMixAndMatch) parts.push("Mix & Match");
  return parts.join(" · ") || "Standard";
}

function ProductActions({ product }: { product: ProductType }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Product actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/products/${product._id}`}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </Link>
        </DropdownMenuItem>
        <Delete item="product" id={product._id} compact />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function renderProductCard(product: ProductType, region: Region) {
  return (
    <div className="flex gap-3">
      <EntityThumbnail src={product.media?.[0]} alt={product.title} />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/products/${product._id}`}
              className="font-semibold text-foreground hover:text-primary"
            >
              {product.title}
            </Link>
            <p className="text-xs text-muted-foreground">
              {[product.category, product.subcategory].filter(Boolean).join(" / ") || "Uncategorized"}
              {product.type && product.type !== "standard"
                ? ` · ${PRODUCT_KIND_LABELS[product.type as ProductKind] || product.type}`
                : ""}
              {product.isBundle ? " · Bundle" : ""}
            </p>
          </div>
          <ProductActions product={product} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">
            {product.price != null ? formatMoney(product.price, region) : "—"}
          </p>
          <StockStepper productId={product._id} stock={product.stock ?? 0} />
        </div>
      </div>
    </div>
  );
}

export function getColumns(region: Region): ColumnDef<ProductType>[] {
  return [
  {
    accessorKey: "title",
    header: "Product",
    meta: { sticky: true },
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <EntityThumbnail src={row.original.media?.[0]} alt={row.original.title} />
        <Link
          href={`/products/${row.original._id}`}
          className="font-medium text-foreground hover:text-primary"
        >
          {row.original.title}
        </Link>
      </div>
    ),
  },
  {
    accessorKey: "category",
    header: "Category",
    cell: ({ row }) =>
      [row.original.category, row.original.subcategory].filter(Boolean).join(" / ") || "—",
  },
  {
    id: "sizes",
    header: "Sizes",
    meta: { hideOnMobile: true },
    cell: ({ row }) =>
      row.original.sizes?.length
        ? row.original.sizes.map((s) => s.name).join(", ")
        : (row.original as { weight?: string }).weight || "—",
  },
  {
    accessorKey: "isBundle",
    header: "Type",
    meta: { hideOnMobile: true },
    cell: ({ row }) => productKindLabel(row.original),
  },
  {
    accessorKey: "collections",
    header: "Collections",
    meta: { hideOnMobile: true },
    cell: ({ row }) =>
      row.original.collections?.map((collection) => collection.title).join(", ") || "—",
  },
  {
    accessorKey: "price",
    header: "Price",
    cell: ({ row }) =>
      row.original.price != null ? formatMoney(row.original.price, region) : "—",
  },
  {
    accessorKey: "discount",
    header: "Discount",
    meta: { hideOnMobile: true },
    cell: ({ row }) => `${row.original.discount}%`,
  },
  {
    id: "stock",
    header: "Stock",
    cell: ({ row }) => (
      <StockStepper productId={row.original._id} stock={row.original.stock ?? 0} />
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => <ProductActions product={row.original} />,
  },
  ];
}
