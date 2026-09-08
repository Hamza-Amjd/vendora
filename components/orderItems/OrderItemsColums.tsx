"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { OrderItemType } from "@/lib/types";
import Image from "next/image";
import { lineItemUnitPrice } from "@/lib/orderTotals";

const formatCad = (n: number) =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 }).format(n);

export const columns: ColumnDef<OrderItemType>[] = [
  {
    accessorKey: "product",
    header: "Product",
    cell: ({ row }) => {
      const isCustom = row.original.isCustom;
      if (isCustom) {
        return (
          <div className="flex flex-col gap-1 py-1">
            <p className="font-bold text-blue-1">Custom: {row.original.customName}</p>
            <p className="text-xs text-grey-2/80 leading-relaxed italic line-clamp-2">&quot;{row.original.customDescription}&quot;</p>
            {row.original.customSpecs && (
              <div className="mt-2 text-xs bg-blue-50 text-blue-800 p-2 rounded border border-blue-100 italic">
                <span className="font-bold not-italic">Specs: </span> {row.original.customSpecs}
              </div>
            )}
          </div>
        );
      }
      const title = row.original.title || row.original.product?.title || "Unknown Product";
      const image = row.original.image || row.original.product?.media?.[0];
      return (
        <div className="flex items-center gap-2">
          {image && (
            <Image
              src={image}
              alt={title}
              width={40}
              height={40}
              className="w-10 h-10 rounded-lg object-cover"
            />
          )}
          {row.original.product?._id ? (
            <Link
              href={`/products/${row.original.product._id}`}
              className="hover:text-red-1 font-medium"
            >
              {title}
            </Link>
          ) : (
            <span className="font-medium">{title}</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "color",
    header: "Color",
  },
  {
    accessorKey: "size",
    header: "Size",
    cell: ({ row }) => row.original.isCustom ? "N/A" : row.original.size
  },
  {
    accessorKey: "quantity",
    header: "Quantity",
  },
  {
    header: "Price",
    cell: ({ row }) => {
      return <p>{formatCad(lineItemUnitPrice(row.original))}</p>
    }
  },
  {
    header: "Total",
    cell: ({ row }) => {
      return <p>{formatCad(lineItemUnitPrice(row.original) * row.original.quantity)}</p>
    }
  }
];
