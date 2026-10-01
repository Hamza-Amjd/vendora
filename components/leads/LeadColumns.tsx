"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";

import { Badge } from "@/components/ui/badge";
import EntityThumbnail from "../custom ui/EntityThumbnail";

export interface LeadType {
  _id: string;
  name?: string;
  email: string;
  type: "newsletter" | "loyalty" | "campaign";
  source?: string;
  status: "pending" | "actioned";
  createdAt: string;
}

function sourceLabel(lead: Pick<LeadType, "type" | "source">): string {
  if (lead.type === "loyalty") return "Loyalty Program";
  if (lead.type === "campaign") return lead.source || "Campaign";
  return "Newsletter";
}

export function renderLeadCard(lead: LeadType) {
  const displayName = lead.name || "N/A";
  return (
    <div className="flex items-center gap-3">
      <EntityThumbnail
        alt={lead.name || lead.email || "Lead"}
        isAvatar
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{displayName}</p>
        <p className="truncate text-xs text-muted-foreground">{lead.email}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge variant={lead.type === "loyalty" ? "default" : "secondary"}>{sourceLabel(lead)}</Badge>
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
          alt={row.original.name || row.original.email || "Lead"}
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
    accessorKey: "type",
    header: "Source",
    cell: ({ row }) => (
      <Badge variant={row.original.type === "loyalty" ? "default" : "secondary"}>{sourceLabel(row.original)}</Badge>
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
