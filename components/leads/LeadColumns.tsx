"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import EntityThumbnail from "../custom ui/EntityThumbnail";

export interface LeadType {
  _id: string;
  name?: string;
  email: string;
  type: "newsletter" | "loyalty";
  status: "pending" | "actioned";
  createdAt: string;
}

export function renderLeadCard(lead: LeadType) {
  const name = lead.name || lead.email;
  return (
    <div className="flex items-center gap-3">
      <EntityThumbnail alt={name} fallback={name} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{lead.name || "N/A"}</p>
        <p className="truncate text-xs text-muted-foreground">{lead.email}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge variant={lead.type === "loyalty" ? "default" : "secondary"}>
            {lead.type === "loyalty" ? "Loyalty Program" : "Newsletter"}
          </Badge>
          <Badge className={lead.status === "pending" ? "bg-yellow-500" : "bg-green-500"}>
            {lead.status}
          </Badge>
        </div>
      </div>
    </div>
  );
}

export const columns: ColumnDef<LeadType>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <EntityThumbnail
          alt={row.original.name || row.original.email}
          fallback={row.original.name || row.original.email}
        />
        <span>{row.original.name || "N/A"}</span>
      </div>
    ),
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "type",
    header: "Source",
    cell: ({ row }) => (
      <Badge variant={row.original.type === "loyalty" ? "default" : "secondary"}>
        {row.original.type === "loyalty" ? "Loyalty Program" : "Newsletter"}
      </Badge>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge className={row.original.status === "pending" ? "bg-yellow-500" : "bg-green-500"}>
        {row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Joined Date",
    meta: { hideOnMobile: true },
    cell: ({ row }) => format(new Date(row.original.createdAt), "MMM d, yyyy"),
  },
];
