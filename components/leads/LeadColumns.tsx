"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export interface LeadType {
    _id: string;
    name?: string;
    email: string;
    type: "newsletter" | "loyalty";
    status: "pending" | "actioned";
    createdAt: string;
}

export const columns: ColumnDef<LeadType>[] = [
    {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => row.original.name || "N/A",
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
        cell: ({ row }) => format(new Date(row.original.createdAt), "MMM d, yyyy"),
    },
];
