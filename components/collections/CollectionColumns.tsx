"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";

import Delete from "../custom ui/Delete";
import EntityThumbnail from "../custom ui/EntityThumbnail";
import { CollectionType } from "@/lib/types";

export function renderCollectionCard(collection: CollectionType) {
  return (
    <div className="flex items-center gap-3">
      <EntityThumbnail src={collection.image} alt={collection.title} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/collections/${collection._id}`}
          className="font-semibold text-foreground hover:text-primary"
        >
          {collection.title}
        </Link>
        <p className="text-xs text-muted-foreground">
          {collection.products?.length ?? 0} product
          {(collection.products?.length ?? 0) === 1 ? "" : "s"}
        </p>
      </div>
      <Delete item="collection" id={collection._id} />
    </div>
  );
}

export const columns: ColumnDef<CollectionType>[] = [
  {
    accessorKey: "title",
    header: "Title",
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <EntityThumbnail src={row.original.image} alt={row.original.title} />
        <Link
          href={`/collections/${row.original._id}`}
          className="font-medium text-foreground hover:text-primary"
        >
          {row.original.title}
        </Link>
      </div>
    ),
  },
  {
    accessorKey: "products",
    header: "Products",
    cell: ({ row }) => <p>{row.original.products?.length ?? 0}</p>,
  },
  {
    id: "actions",
    cell: ({ row }) => <Delete item="collection" id={row.original._id} />,
  },
];
